-- Trabalho, Parte 5: backoffice (verificação, revisão de ofertas, denúncias, configuração, números, IEFP) e
-- tarefas diárias (pg_cron). Tudo o que muda acessos, aprovações ou moderação escreve em audit_log.

-- ---------------------------------------------------------------------------
-- Verificação de perfis profissionais (administração de Construir e Direção)
-- ---------------------------------------------------------------------------
create or replace function public.work_verify_business(p_business_id uuid, p_action text, p_note text default null,
                                                       p_checklist jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare b public.business_profiles; v_months integer; v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.is_work_admin() then raise exception 'work.err.forbidden'; end if;
  select * into b from public.business_profiles where id = p_business_id for update;
  if b.id is null then raise exception 'work.err.forbidden'; end if;
  if p_action = 'verify' then
    if not (coalesce((p_checklist ->> 'nif')::boolean, false) and coalesce((p_checklist ->> 'impic')::boolean, false)
            and coalesce((p_checklist ->> 'insurance')::boolean, false)) then
      raise exception 'work.err.checklist';
    end if;
    v_months := public.work_setting_int('verification_months', 6);
    update public.business_profiles
       set verification_status = 'verified', verified_by = auth.uid(), verified_at = now(),
           expires_at = now() + make_interval(months => v_months), verification_notes = v_note
     where id = b.id;
    perform public.notify(b.user_id, 'notif.workVerified', jsonb_build_object('months', v_months), '/trabalho/recrutar/perfil');
    perform public.queue_email(b.user_id, 'work_verified', jsonb_build_object('company', b.legal_name, 'months', v_months));
  elsif p_action in ('reject', 'suspend') then
    if v_note is null then raise exception 'work.err.noteRequired'; end if;
    update public.business_profiles
       set verification_status = case p_action when 'reject' then 'rejected' else 'suspended' end,
           verified_by = auth.uid(), verification_notes = v_note, expires_at = null
     where id = b.id;
    update public.job_offers set status = 'paused' where business_id = b.id and status in ('published', 'pending_review');
    perform public.notify(b.user_id, 'notif.workVerificationRejected', jsonb_build_object('note', v_note), '/trabalho/recrutar/perfil');
    perform public.queue_email(b.user_id, 'work_verification_rejected', jsonb_build_object('company', b.legal_name, 'note', v_note));
  else
    raise exception 'work.err.invalid';
  end if;
  insert into public.audit_log (actor_id, action, entity, entity_id, after)
  values (auth.uid(), 'work:verify_' || p_action, 'business_profiles', b.id,
          jsonb_build_object('checklist', p_checklist, 'note', v_note));
end $$;

-- Ofertas em revisão: publicar ou recusar com motivo.
create or replace function public.work_review_offer(p_offer_id uuid, p_publish boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare o public.job_offers;
begin
  if not public.is_work_admin() then raise exception 'work.err.forbidden'; end if;
  select * into o from public.job_offers where id = p_offer_id;
  if o.id is null or o.status <> 'pending_review' then raise exception 'work.err.responseClosed'; end if;
  if not p_publish and nullif(btrim(coalesce(p_reason, '')), '') is null then raise exception 'work.err.noteRequired'; end if;
  update public.job_offers
     set status = case when p_publish then 'published' else 'rejected' end,
         review_reason = case when p_publish then o.review_reason else left(btrim(p_reason), 500) end
   where id = o.id;
  perform public.notify((select user_id from public.business_profiles where id = o.business_id),
    case when p_publish then 'notif.workOfferApproved' else 'notif.workOfferRejected' end,
    jsonb_build_object('reason', coalesce(p_reason, '')), '/trabalho/recrutar/ofertas/' || o.id);
end $$;

-- Denúncias: procedente (pausa a oferta denunciada) ou sem fundamento.
create or replace function public.work_handle_report(p_report_id uuid, p_upheld boolean)
returns void language plpgsql security definer set search_path = public as $$
declare r public.reports;
begin
  if not public.is_work_admin() then raise exception 'work.err.forbidden'; end if;
  update public.reports set status = case when p_upheld then 'upheld' else 'dismissed' end,
         handled_by = auth.uid(), handled_at = now()
   where id = p_report_id and status = 'open' returning * into r;
  if r.id is null then raise exception 'work.err.responseClosed'; end if;
  if p_upheld and r.target_kind = 'offer' then
    update public.job_offers set status = 'paused' where id = r.target_id and status in ('published', 'pending_review');
  end if;
end $$;

-- Configuração do Trabalho (salário mínimo, validade da verificação): com motivo e registo. Só vale para ofertas
-- novas ou alteradas (o salário mínimo é verificado quando a oferta é criada ou o salário muda).
create or replace function public.work_set_setting(p_key text, p_value integer, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_old jsonb;
begin
  if not public.is_work_admin() then raise exception 'work.err.forbidden'; end if;
  if p_key not in ('min_wage_monthly_cents', 'verification_months') then raise exception 'work.err.invalid'; end if;
  if nullif(btrim(coalesce(p_reason, '')), '') is null then raise exception 'work.err.noteRequired'; end if;
  if (p_key = 'verification_months' and p_value not between 1 and 36)
     or (p_key = 'min_wage_monthly_cents' and p_value not between 50000 and 500000) then
    raise exception 'work.err.invalid';
  end if;
  select value into v_old from public.settings where key = p_key;
  insert into public.settings (key, value, updated_at) values (p_key, to_jsonb(p_value), now())
  on conflict (key) do update set value = excluded.value, updated_at = now();
  insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
  values (auth.uid(), 'settings:' || p_key, 'settings', null, jsonb_build_object('value', v_old),
          jsonb_build_object('value', p_value, 'reason', btrim(p_reason)));
end $$;

-- ---------------------------------------------------------------------------
-- Números e exportação anual para o IEFP
-- ---------------------------------------------------------------------------
create or replace function public.work_admin_stats()
returns table (district text, trade text, active_offers integer, interested integer, hires integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_work_admin() then raise exception 'work.err.forbidden'; end if;
  return query
    select d.name, i.key,
           count(distinct o.id) filter (where o.status = 'published')::integer,
           count(r.id) filter (where r.status <> 'withdrawn')::integer,
           count(r.id) filter (where r.status = 'hired' and r.hired_confirmed_by_worker_at is not null)::integer
    from public.job_offers o
    join public.job_offer_trades t on t.offer_id = o.id
    join public.catalog_items i on i.id = t.trade_id
    join public.municipalities m on m.code = o.concelho_id
    join public.districts d on d.code = m.district_code
    left join public.job_responses r on r.offer_id = o.id
    group by d.name, i.key
    order by d.name, i.key;
end $$;

-- Colocações (contratação confirmada pelos dois lados) de um ano: só dados da empresa e da oferta, sem dados
-- da pessoa contratada. Fica em audit_log.
create or replace function public.work_iefp_placements(p_year integer)
returns table (nipc text, company text, trade text, concelho text, contract_type text, start_date date)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_work_admin() then raise exception 'work.err.forbidden'; end if;
  insert into public.audit_log (actor_id, action, entity, entity_id, after)
  values (auth.uid(), 'work:iefp_export', 'job_responses', null, jsonb_build_object('year', p_year));
  return query
    select b.nif, b.legal_name,
           (select string_agg(i.key, ',' order by i.sort_order) from public.job_offer_trades t
              join public.catalog_items i on i.id = t.trade_id where t.offer_id = o.id),
           m.name, coalesce(o.contract_type, o.kind), o.start_date
    from public.job_responses r
    join public.job_offers o on o.id = r.offer_id
    join public.business_profiles b on b.id = o.business_id
    join public.municipalities m on m.code = o.concelho_id
    where r.status = 'hired' and r.hired_confirmed_by_worker_at is not null
      and extract(year from r.hired_confirmed_by_worker_at) = p_year
    order by b.legal_name, o.start_date;
end $$;

-- ---------------------------------------------------------------------------
-- Tarefas diárias
-- ---------------------------------------------------------------------------
alter table public.worker_profiles add column cv_inactive_warned_at timestamptz;
alter table public.business_profiles add column expiry_warned_at timestamptz;

-- Ficheiros do Storage a apagar (CVs apagados por inatividade): a BD não apaga ficheiros; o backoffice limpa-os.
create table public.work_file_cleanup (
  id uuid primary key default gen_random_uuid(),
  bucket text not null check (bucket in ('trabalho-fotos', 'trabalho-docs')),
  path text not null,
  created_at timestamptz not null default now()
);
alter table public.work_file_cleanup enable row level security;
create policy "admin do Trabalho lê ficheiros a apagar" on public.work_file_cleanup for select to authenticated
  using (public.is_work_admin());
create policy "admin do Trabalho limpa ficheiros" on public.work_file_cleanup for delete to authenticated
  using (public.is_work_admin());

-- Usar a plataforma volta a contar o tempo de inatividade (e cancela o aviso).
create or replace function public.work_touch()
returns void language sql security definer set search_path = public as $$
  update public.worker_profiles set last_active_at = now(), cv_inactive_warned_at = null where user_id = auth.uid();
$$;

create or replace function public.work_daily_maintenance()
returns jsonb language plpgsql security definer set search_path = public as $$
declare b record; w record; v_expired integer := 0; v_warned integer := 0; v_cv_warned integer := 0;
        v_cv_deleted integer := 0; v_closed integer := 0;
begin
  -- 1. Verificações fora de prazo: expiram e as ofertas dessas empresas ficam em pausa.
  for b in update public.business_profiles set verification_status = 'expired'
           where verification_status = 'verified' and expires_at <= now() returning id, user_id, legal_name loop
    update public.job_offers set status = 'paused' where business_id = b.id and status in ('published', 'pending_review');
    perform public.notify(b.user_id, 'notif.workVerificationExpired', '{}'::jsonb, '/trabalho/recrutar/perfil');
    perform public.queue_email(b.user_id, 'work_verification_expired', jsonb_build_object('company', b.legal_name));
    insert into public.audit_log (actor_id, action, entity, entity_id) values (null, 'work:verification_expired', 'business_profiles', b.id);
    v_expired := v_expired + 1;
  end loop;

  -- 2. Aviso 30 dias antes de expirar (uma vez por verificação).
  for b in update public.business_profiles set expiry_warned_at = now()
           where verification_status = 'verified' and expires_at <= now() + interval '30 days'
             and (expiry_warned_at is null or expiry_warned_at < verified_at) returning id, user_id, legal_name, expires_at loop
    perform public.notify(b.user_id, 'notif.workVerificationExpiring', jsonb_build_object('date', b.expires_at::date), '/trabalho/recrutar/perfil');
    perform public.queue_email(b.user_id, 'work_verification_expiring', jsonb_build_object('company', b.legal_name, 'date', b.expires_at::date));
    v_warned := v_warned + 1;
  end loop;

  -- 3. CV sem uso há 24 meses: aviso; 30 dias depois do aviso (sem uso), o CV é apagado (a conta fica).
  for w in update public.worker_profiles set cv_inactive_warned_at = now()
           where cv_inactive_warned_at is null and last_active_at < now() - interval '24 months' returning user_id loop
    perform public.notify(w.user_id, 'notif.workCvInactive', '{}'::jsonb, '/trabalho/procuro/cv');
    perform public.queue_email(w.user_id, 'work_cv_inactive', '{}'::jsonb);
    v_cv_warned := v_cv_warned + 1;
  end loop;
  for w in select user_id, safety_training_file from public.worker_profiles
           where cv_inactive_warned_at < now() - interval '30 days' and last_active_at < now() - interval '24 months' loop
    insert into public.work_file_cleanup (bucket, path) select 'trabalho-fotos', path from public.worker_photos where worker_id = w.user_id;
    if w.safety_training_file is not null then
      insert into public.work_file_cleanup (bucket, path) values ('trabalho-docs', w.safety_training_file);
    end if;
    delete from public.worker_profiles where user_id = w.user_id;
    delete from public.user_area_roles where user_id = w.user_id and area = 'work' and role = 'worker';
    insert into public.audit_log (actor_id, action, entity, entity_id) values (null, 'work:cv_inactive_deleted', 'worker_profiles', w.user_id);
    v_cv_deleted := v_cv_deleted + 1;
  end loop;

  -- 4. Ofertas cujo início passou há mais de 60 dias: fechadas.
  update public.job_offers set status = 'closed'
  where status in ('published', 'paused', 'pending_review') and start_date < current_date - 60;
  get diagnostics v_closed = row_count;

  return jsonb_build_object('expired', v_expired, 'expiry_warned', v_warned, 'cv_warned', v_cv_warned,
                            'cv_deleted', v_cv_deleted, 'offers_closed', v_closed);
end $$;
revoke execute on function public.work_daily_maintenance() from public, anon, authenticated;
select cron.schedule('work-daily-maintenance', '30 3 * * *', 'select public.work_daily_maintenance()');

revoke execute on function public.work_verify_business(uuid, text, text, jsonb), public.work_review_offer(uuid, boolean, text),
  public.work_handle_report(uuid, boolean), public.work_set_setting(text, integer, text), public.work_admin_stats(),
  public.work_iefp_placements(integer) from public, anon;
grant execute on function public.work_verify_business(uuid, text, text, jsonb), public.work_review_offer(uuid, boolean, text),
  public.work_handle_report(uuid, boolean), public.work_set_setting(text, integer, text), public.work_admin_stats(),
  public.work_iefp_placements(integer) to authenticated;
