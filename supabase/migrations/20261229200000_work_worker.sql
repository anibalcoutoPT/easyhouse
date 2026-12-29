-- Trabalho (Parte 3): o lado de quem procura trabalho.
--  * work_offer_rows(user): uma linha por oferta publicada (ou a que a pessoa já respondeu), com `matches` (ofício,
--    zona, tipo) e a resposta dela. offers_for_me(), o detalhe e "As minhas candidaturas" saem daqui.
--  * work_save_profile(jsonb): perfil, ofícios e zonas de uma vez (RLS do próprio).
--  * Interesse, responder ao pedido de contacto, desistir, confirmar a contratação.
--  * Descarregar os meus dados (JSON) e apagar o CV (com audit_log; a conta apaga-se no servidor web).
--  * Avisos (notifications + email_outbox) e o resumo diário de ofertas novas (pg_cron, no máximo 1 por dia).
--  * Traduções dos ofícios e das listas que o trabalhador vê (a rever por um nativo antes do piloto).

alter table public.worker_profiles add column last_digest_at timestamptz;

-- Apagar a conta (RGPD): o registo de auditoria fica, sem o autor.
alter table public.audit_log drop constraint audit_log_actor_id_fkey;
alter table public.audit_log add constraint audit_log_actor_id_fkey
  foreign key (actor_id) references public.profiles (id) on delete set null;

-- ---------------------------------------------------------------------------
-- Ofertas vistas por uma pessoa
-- ---------------------------------------------------------------------------
create or replace function public.work_offer_rows(p_user uuid)
returns table (
  id uuid, kind text, trade_keys text[], vacancies integer, concelho_id text, concelho_name text, district_name text,
  start_date date, contract_type text, duration_months integer, schedule text,
  salary_min_cents integer, salary_max_cents integer, price_mode text, price_value_cents integer,
  include_keys text[], requirements jsonb, notes text, status text, published_at timestamptz,
  business_id uuid, business_name text, business_kind text, business_nif text, impic_number text, impic_kind text,
  verified_at timestamptz, business_valid boolean, matches boolean,
  my_response_id uuid, my_response_status text, my_origin text, my_contact_shared_at timestamptz,
  my_hired_at timestamptz, my_hired_confirmed_at timestamptz, my_response_at timestamptz)
language sql stable security definer set search_path = public as $$
  with me as (
    select w.user_id, w.whole_district_id,
           exists (select 1 from public.business_profiles b
                   where b.user_id = w.user_id and b.kind = 'self_employed' and b.impic_number is not null
                     and public.business_is_valid(b.id)) as can_subcontract
    from public.worker_profiles w where w.user_id = p_user
  )
  select o.id, o.kind,
         array(select i.key from public.job_offer_trades t join public.catalog_items i on i.id = t.trade_id
               where t.offer_id = o.id order by i.sort_order),
         o.vacancies, o.concelho_id, m.name, d.name, o.start_date, o.contract_type, o.duration_months, o.schedule,
         o.salary_min_cents, o.salary_max_cents, o.price_mode, o.price_value_cents,
         array(select i.key from public.job_offer_includes x join public.catalog_items i on i.id = x.item_id
               where x.offer_id = o.id order by i.sort_order),
         o.requirements, o.notes, o.status, o.published_at,
         b.id, b.legal_name, b.kind, b.nif, b.impic_number, b.impic_kind, b.verified_at,
         public.business_is_valid(b.id),
         (o.status = 'published' and public.business_is_valid(b.id)
          and (o.kind = 'employment' or me.can_subcontract)
          and exists (select 1 from public.job_offer_trades t join public.worker_trades wt on wt.trade_id = t.trade_id
                      where t.offer_id = o.id and wt.worker_id = me.user_id)
          and (exists (select 1 from public.worker_areas a where a.worker_id = me.user_id and a.concelho_id = o.concelho_id)
               or me.whole_district_id = m.district_code)),
         r.id, r.status, r.origin, r.contact_shared_at, r.hired_at, r.hired_confirmed_by_worker_at, r.created_at
  from me
  join public.job_offers o on true
  join public.business_profiles b on b.id = o.business_id
  join public.municipalities m on m.code = o.concelho_id
  join public.districts d on d.code = m.district_code
  left join public.job_responses r on r.offer_id = o.id and r.worker_user_id = me.user_id
  where b.user_id <> me.user_id
    and ((o.status = 'published' and public.business_is_valid(b.id)) or r.id is not null);
$$;
revoke execute on function public.work_offer_rows(uuid) from public, anon, authenticated;

-- Ofertas para mim: as que batem com o meu ofício e zona; início mais próximo primeiro.
create or replace function public.offers_for_me()
returns table (
  id uuid, kind text, trade_keys text[], vacancies integer, concelho_id text, concelho_name text, district_name text,
  start_date date, contract_type text, duration_months integer, schedule text,
  salary_min_cents integer, salary_max_cents integer, price_mode text, price_value_cents integer,
  include_keys text[], requirements jsonb, notes text, published_at timestamptz,
  business_id uuid, business_name text, business_kind text, impic_number text, impic_kind text,
  verified_at timestamptz, my_response_status text)
language sql stable security definer set search_path = public as $$
  select r.id, r.kind, r.trade_keys, r.vacancies, r.concelho_id, r.concelho_name, r.district_name, r.start_date,
         r.contract_type, r.duration_months, r.schedule, r.salary_min_cents, r.salary_max_cents, r.price_mode,
         r.price_value_cents, r.include_keys, r.requirements, r.notes, r.published_at, r.business_id, r.business_name,
         r.business_kind, r.impic_number, r.impic_kind, r.verified_at, r.my_response_status
  from public.work_offer_rows(auth.uid()) r
  where r.matches
  order by r.start_date, r.published_at desc;
$$;

-- Detalhe de uma oferta (publicada, ou uma a que respondi) e as minhas candidaturas.

create or replace function public.work_offer_detail(p_offer_id uuid)
returns table (
  id uuid, kind text, trade_keys text[], vacancies integer, concelho_id text, concelho_name text, district_name text,
  start_date date, contract_type text, duration_months integer, schedule text,
  salary_min_cents integer, salary_max_cents integer, price_mode text, price_value_cents integer,
  include_keys text[], requirements jsonb, notes text, status text, published_at timestamptz,
  business_id uuid, business_name text, business_kind text, business_nif text, impic_number text, impic_kind text,
  verified_at timestamptz, business_valid boolean, matches boolean,
  my_response_id uuid, my_response_status text, my_origin text, my_contact_shared_at timestamptz,
  my_hired_at timestamptz, my_hired_confirmed_at timestamptz, my_response_at timestamptz)
language sql stable security definer set search_path = public as $$
  select * from public.work_offer_rows(auth.uid()) r where r.id = p_offer_id;
$$;

create or replace function public.work_my_responses()
returns table (
  id uuid, kind text, trade_keys text[], vacancies integer, concelho_id text, concelho_name text, district_name text,
  start_date date, contract_type text, duration_months integer, schedule text,
  salary_min_cents integer, salary_max_cents integer, price_mode text, price_value_cents integer,
  include_keys text[], requirements jsonb, notes text, status text, published_at timestamptz,
  business_id uuid, business_name text, business_kind text, business_nif text, impic_number text, impic_kind text,
  verified_at timestamptz, business_valid boolean, matches boolean,
  my_response_id uuid, my_response_status text, my_origin text, my_contact_shared_at timestamptz,
  my_hired_at timestamptz, my_hired_confirmed_at timestamptz, my_response_at timestamptz)
language sql stable security definer set search_path = public as $$
  select * from public.work_offer_rows(auth.uid()) r where r.my_response_id is not null order by r.my_response_at desc;
$$;

-- ---------------------------------------------------------------------------
-- Perfil de quem procura trabalho (CV): tudo de uma vez
-- {"display_name","available_from","languages":[],"driving_licence","safety_training","about","visible",
--  "whole_district_id","areas":["1304"],"trades":[{"key":"mason","years":10}],"consent":true}
-- Só o servidor (service role), no registo com confirmação de email, pode indicar "user_id" de outra pessoa.
-- ---------------------------------------------------------------------------
create or replace function public.work_save_profile(p jsonb)
returns void language plpgsql security invoker set search_path = public as $$
declare
  v_uid uuid := case when auth.role() = 'service_role' then (p ->> 'user_id')::uuid else auth.uid() end;
  v_exists boolean;
  v_trades jsonb := coalesce(p -> 'trades', '[]'::jsonb);
  v_areas text[] := array(select jsonb_array_elements_text(coalesce(p -> 'areas', '[]'::jsonb)));
  v_district text := nullif(p ->> 'whole_district_id', '');
begin
  if v_uid is null then raise exception 'work.err.forbidden'; end if;
  select exists (select 1 from public.worker_profiles where user_id = v_uid) into v_exists;
  if not v_exists and coalesce((p ->> 'consent')::boolean, false) is not true then raise exception 'work.err.consent'; end if;
  if jsonb_typeof(v_trades) <> 'array' or jsonb_array_length(v_trades) = 0 then raise exception 'work.err.noTrade'; end if;
  if v_district is null and cardinality(v_areas) = 0 then raise exception 'work.err.noArea'; end if;
  if v_district is null and cardinality(v_areas) > 8 then raise exception 'work.err.tooManyAreas'; end if;

  insert into public.worker_profiles as w (user_id, display_name, available_from, languages, driving_licence,
    safety_training, about, visible, whole_district_id, consent_at, last_active_at)
  values (v_uid, btrim(p ->> 'display_name'), nullif(p ->> 'available_from', '')::date,
    coalesce(array(select jsonb_array_elements_text(p -> 'languages')), '{}'),
    coalesce(nullif(p ->> 'driving_licence', ''), 'none'), coalesce((p ->> 'safety_training')::boolean, false),
    nullif(btrim(p ->> 'about'), ''), coalesce((p ->> 'visible')::boolean, true), v_district, now(), now())
  on conflict (user_id) do update set
    display_name = excluded.display_name, available_from = excluded.available_from, languages = excluded.languages,
    driving_licence = excluded.driving_licence, safety_training = excluded.safety_training, about = excluded.about,
    visible = excluded.visible, whole_district_id = excluded.whole_district_id, last_active_at = now();

  delete from public.worker_trades where worker_id = v_uid;
  insert into public.worker_trades (worker_id, trade_id, years)
  select v_uid, i.id, least(greatest(coalesce((t ->> 'years')::integer, 0), 0), 60)
  from jsonb_array_elements(v_trades) t
  join public.catalog_items i on i.list_key = 'trades' and i.key = t ->> 'key' and i.active;
  if not found then raise exception 'work.err.noTrade'; end if;

  delete from public.worker_areas where worker_id = v_uid;
  if v_district is null then
    insert into public.worker_areas (worker_id, concelho_id)
    select v_uid, a from unnest(v_areas) a join public.municipalities m on m.code = a and m.active;
  end if;
end $$;

-- Visibilidade ("Empresas verificadas podem encontrar-me") e data de início, sem mexer no resto.
create or replace function public.work_set_visible(p_visible boolean)
returns void language sql security invoker set search_path = public as $$
  update public.worker_profiles set visible = p_visible, last_active_at = now() where user_id = auth.uid();
$$;

-- Marca atividade (o CV inativo há 24 meses é apagado pela tarefa diária).
create or replace function public.work_touch()
returns void language sql security invoker set search_path = public as $$
  update public.worker_profiles set last_active_at = now()
  where user_id = auth.uid() and last_active_at < now() - interval '1 hour';
$$;

-- ---------------------------------------------------------------------------
-- Respostas do lado do trabalhador
-- ---------------------------------------------------------------------------
create or replace function public.work_express_interest(p_offer_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_row record; v_id uuid;
begin
  if not exists (select 1 from public.worker_profiles where user_id = auth.uid()) then raise exception 'work.err.noProfile'; end if;
  select * into v_row from public.work_offer_rows(auth.uid()) r where r.id = p_offer_id;
  if v_row.id is null or v_row.status <> 'published' or not v_row.business_valid then raise exception 'work.err.offerClosed'; end if;
  if v_row.my_response_id is not null then
    if v_row.my_response_status = 'withdrawn' then
      update public.job_responses set status = 'new', origin = 'interest' where id = v_row.my_response_id;
      return v_row.my_response_id;
    end if;
    raise exception 'work.err.alreadyApplied';
  end if;
  if v_row.kind = 'subcontract' and not v_row.matches then raise exception 'work.err.subcontractOnly'; end if;
  insert into public.job_responses (offer_id, worker_user_id, origin) values (p_offer_id, auth.uid(), 'interest')
  returning id into v_id;
  update public.worker_profiles set last_active_at = now() where user_id = auth.uid();
  return v_id;
end $$;

-- "A empresa quer falar consigo": Sim → partilha o telemóvel; Não → não avança.
create or replace function public.work_answer_contact(p_response_id uuid, p_accept boolean, p_phone text default null)
returns void language plpgsql security definer set search_path = public as $$
declare r public.job_responses;
begin
  select * into r from public.job_responses where id = p_response_id;
  if r.id is null or r.worker_user_id <> auth.uid() then raise exception 'work.err.forbidden'; end if;
  if p_accept then
    if coalesce(nullif(btrim(p_phone), ''), (select phone from public.profiles where id = auth.uid())) is null then
      raise exception 'work.err.phone';
    end if;
    perform public.work_share_contact(p_response_id, nullif(btrim(p_phone), ''));
  else
    update public.job_responses set status = 'withdrawn' where id = p_response_id and status in ('new', 'contact_requested');
  end if;
end $$;

create or replace function public.work_withdraw(p_response_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.job_responses set status = 'withdrawn'
  where id = p_response_id and worker_user_id = auth.uid() and status in ('new', 'contact_requested', 'contact_shared');
  if not found then raise exception 'work.err.responseClosed'; end if;
end $$;

create or replace function public.work_confirm_hired(p_response_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.job_responses set hired_confirmed_by_worker_at = now()
  where id = p_response_id and worker_user_id = auth.uid() and status = 'hired' and hired_confirmed_by_worker_at is null;
  if not found then raise exception 'work.err.responseClosed'; end if;
end $$;

-- ---------------------------------------------------------------------------
-- Papéis do Trabalho: criados e retirados pelas próprias funções (não por quem as chama)
-- ---------------------------------------------------------------------------
-- "Ninguém altera os próprios acessos" continua a valer. A única exceção são os papéis da área work, quando quem os
-- muda é work_sync_role / work_delete_my_data (security definer), que ligam easyhouse.work_role_sync só nesta
-- transação. Esses papéis não dão acesso a nada de outros: são o próprio CV ou o próprio perfil de empresa.
create or replace function public.prevent_self_role_change()
returns trigger language plpgsql as $$
begin
  if auth.uid() is not null and coalesce(new.user_id, old.user_id) = auth.uid() then
    if coalesce(new.area, old.area) = 'work' and (tg_op = 'DELETE' or new.area = 'work')
       and current_setting('easyhouse.work_role_sync', true) = 'on' then
      return coalesce(new, old);
    end if;
    raise exception 'Não pode alterar os seus próprios acessos';
  end if;
  return coalesce(new, old);
end $$;

create or replace function public.work_sync_role()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_role text;
begin
  perform set_config('easyhouse.work_role_sync', 'on', true);
  if tg_table_name = 'business_profiles' then
    v_role := case new.kind when 'company' then 'business' else 'self_employed' end;
    insert into public.user_area_roles (user_id, area, role) values (new.user_id, 'work', v_role)
    on conflict (user_id, area) do update set role = excluded.role;
  else
    insert into public.user_area_roles (user_id, area, role) values (new.user_id, 'work', 'worker')
    on conflict (user_id, area) do nothing;
  end if;
  perform set_config('easyhouse.work_role_sync', 'off', true);
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- RGPD: os meus dados e apagar o CV
-- ---------------------------------------------------------------------------
create or replace function public.work_my_data()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'exported_at', now(),
    'account', (select jsonb_build_object('email', p.email, 'name', p.name, 'phone', p.phone, 'locale', p.locale)
                from public.profiles p where p.id = auth.uid()),
    'worker_profile', (select to_jsonb(w) - 'user_id' from public.worker_profiles w where w.user_id = auth.uid()),
    'trades', (select coalesce(jsonb_agg(jsonb_build_object('trade', i.key, 'years', t.years)), '[]')
               from public.worker_trades t join public.catalog_items i on i.id = t.trade_id where t.worker_id = auth.uid()),
    'areas', (select coalesce(jsonb_agg(m.name order by m.name), '[]')
              from public.worker_areas a join public.municipalities m on m.code = a.concelho_id where a.worker_id = auth.uid()),
    'photos', (select coalesce(jsonb_agg(ph.path), '[]') from public.worker_photos ph where ph.worker_id = auth.uid()),
    'responses', (select coalesce(jsonb_agg(jsonb_build_object(
                    'company', b.legal_name, 'status', r.status, 'origin', r.origin, 'created_at', r.created_at,
                    'contact_shared_at', r.contact_shared_at, 'hired_at', r.hired_at,
                    'hired_confirmed_at', r.hired_confirmed_by_worker_at)), '[]')
                  from public.job_responses r join public.job_offers o on o.id = r.offer_id
                  join public.business_profiles b on b.id = o.business_id where r.worker_user_id = auth.uid()),
    'references_received', (select coalesce(jsonb_agg(jsonb_build_object('would_recommend', x.would_recommend,
                    'comment', x.comment, 'created_at', x.created_at)), '[]')
                  from public.work_references x where x.to_user = auth.uid()),
    'reports_made', (select coalesce(jsonb_agg(jsonb_build_object('target', x.target_kind, 'reason', x.reason,
                    'status', x.status, 'created_at', x.created_at)), '[]')
                  from public.reports x where x.reporter_id = auth.uid()));
$$;

-- Apaga o CV (perfil, ofícios, zonas, fotos e candidaturas). Devolve os caminhos das fotos e do certificado para
-- o servidor os apagar do Storage. O papel "procuro trabalho" sai; "por conta própria" fica (é outro perfil).
create or replace function public.work_delete_my_data()
returns text[] language plpgsql security definer set search_path = public as $$
declare v_paths text[];
begin
  if auth.uid() is null then raise exception 'work.err.forbidden'; end if;
  select coalesce(array_agg(path), '{}') into v_paths from public.worker_photos where worker_id = auth.uid();
  select v_paths || coalesce(array_agg(safety_training_file) filter (where safety_training_file is not null), '{}')
    into v_paths from public.worker_profiles where user_id = auth.uid();
  delete from public.worker_profiles where user_id = auth.uid();
  perform set_config('easyhouse.work_role_sync', 'on', true);
  delete from public.user_area_roles where user_id = auth.uid() and area = 'work' and role = 'worker';
  perform set_config('easyhouse.work_role_sync', 'off', true);
  insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
  values (auth.uid(), 'work:delete_cv', 'worker_profiles', auth.uid(), null, jsonb_build_object('files', cardinality(v_paths)));
  return v_paths;
end $$;

-- ---------------------------------------------------------------------------
-- Avisos
-- ---------------------------------------------------------------------------
alter table public.email_outbox drop constraint email_outbox_template_check;
alter table public.email_outbox add constraint email_outbox_template_check check (template in (
  'account_approved', 'account_info', 'account_rejected', 'complaint_resolved',
  'area_access_approved', 'area_access_rejected',
  'builder_published', 'builder_rejected', 'eco_approved', 'eco_rejected',
  'work_digest', 'work_contact_request', 'work_invite', 'work_hired',
  'work_verified', 'work_verification_rejected', 'work_verification_expiring', 'work_verification_expired',
  'work_cv_inactive'));

create or replace function public.job_responses_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_owner uuid; v_company text; v_trade text; v_worker text;
begin
  select b.user_id, b.legal_name,
         (select i.labels ->> 'pt-PT' from public.job_offer_trades t join public.catalog_items i on i.id = t.trade_id
          where t.offer_id = o.id order by i.sort_order limit 1)
    into v_owner, v_company, v_trade
  from public.job_offers o join public.business_profiles b on b.id = o.business_id where o.id = new.offer_id;
  select split_part(display_name, ' ', 1) into v_worker from public.worker_profiles where user_id = new.worker_user_id;

  if tg_op = 'INSERT' then
    if new.origin = 'invite' then
      perform public.notify(new.worker_user_id, 'notif.workInvite', jsonb_build_object('company', v_company), '/trabalho/procuro/ofertas/' || new.offer_id);
      perform public.queue_email(new.worker_user_id, 'work_invite', jsonb_build_object('company', v_company, 'offer', new.offer_id));
    else
      perform public.notify(v_owner, 'notif.workInterest', jsonb_build_object('name', v_worker, 'trade', v_trade), '/trabalho/recrutar/ofertas/' || new.offer_id);
    end if;
    return new;
  end if;

  if new.status is distinct from old.status then
    if new.status = 'contact_requested' then
      perform public.notify(new.worker_user_id, 'notif.workContactRequest', jsonb_build_object('company', v_company), '/trabalho/procuro/candidaturas');
      perform public.queue_email(new.worker_user_id, 'work_contact_request', jsonb_build_object('company', v_company));
    elsif new.status = 'contact_shared' then
      perform public.notify(v_owner, 'notif.workContactShared', jsonb_build_object('name', v_worker), '/trabalho/recrutar/ofertas/' || new.offer_id);
    elsif new.status = 'hired' then
      perform public.notify(new.worker_user_id, 'notif.workHired', jsonb_build_object('company', v_company), '/trabalho/procuro/candidaturas');
      perform public.queue_email(new.worker_user_id, 'work_hired', jsonb_build_object('company', v_company));
    elsif new.status = 'withdrawn' then
      perform public.notify(v_owner, 'notif.workWithdrawn', jsonb_build_object('name', v_worker), '/trabalho/recrutar/ofertas/' || new.offer_id);
    end if;
  end if;
  if new.hired_confirmed_by_worker_at is not null and old.hired_confirmed_by_worker_at is null then
    perform public.notify(v_owner, 'notif.workHireConfirmed', jsonb_build_object('name', v_worker), '/trabalho/recrutar/ofertas/' || new.offer_id);
  end if;
  return new;
end $$;
create trigger job_responses_notify after insert or update on public.job_responses
  for each row execute function public.job_responses_notify();

-- Resumo diário: ofertas novas (últimas 24 h) no ofício e zona de cada pessoa; no máximo 1 por dia.
create or replace function public.work_daily_digest()
returns integer language plpgsql security definer set search_path = public as $$
declare w record; v_n integer; v_total integer := 0;
begin
  for w in select user_id from public.worker_profiles
           where last_digest_at is null or last_digest_at < now() - interval '20 hours' loop
    select count(*) into v_n from public.work_offer_rows(w.user_id) r
    where r.matches and r.my_response_id is null and r.published_at > now() - interval '1 day';
    if v_n > 0 then
      perform public.notify(w.user_id, 'notif.workDigest', jsonb_build_object('count', v_n), '/trabalho/procuro/ofertas');
      perform public.queue_email(w.user_id, 'work_digest', jsonb_build_object('count', v_n));
      update public.worker_profiles set last_digest_at = now() where user_id = w.user_id;
      v_total := v_total + 1;
    end if;
  end loop;
  return v_total;
end $$;
revoke execute on function public.work_daily_digest() from public, anon, authenticated;
select cron.schedule('work-daily-digest', '0 8 * * *', 'select public.work_daily_digest()');

-- Tempo real: as duas partes veem as respostas a mudar.
alter publication supabase_realtime add table public.job_responses, public.job_offers;

revoke execute on function public.work_offer_detail(uuid), public.work_my_responses(), public.work_save_profile(jsonb),
  public.work_set_visible(boolean), public.work_touch(), public.work_express_interest(uuid),
  public.work_answer_contact(uuid, boolean, text), public.work_withdraw(uuid), public.work_confirm_hired(uuid),
  public.work_my_data(), public.work_delete_my_data() from public, anon;
grant execute on function public.work_offer_detail(uuid), public.work_my_responses(), public.work_save_profile(jsonb),
  public.work_set_visible(boolean), public.work_touch(), public.work_express_interest(uuid),
  public.work_answer_contact(uuid, boolean, text), public.work_withdraw(uuid), public.work_confirm_hired(uuid),
  public.work_my_data(), public.work_delete_my_data() to authenticated;

-- ---------------------------------------------------------------------------
-- Traduções das listas que o trabalhador vê (es, fr, ro, uk, hi, ne, bn, pt-BR). A rever por um nativo.
-- ---------------------------------------------------------------------------
update public.catalog_items i set labels = i.labels || t.labels::jsonb
from (values
  ('trades', 'mason', '{"es":"Albañil","fr":"Maçon","ro":"Zidar","uk":"Муляр","hi":"राजमिस्त्री","ne":"डकर्मी","bn":"রাজমিস্ত্রি","pt-BR":"Pedreiro"}'),
  ('trades', 'labourer', '{"es":"Peón","fr":"Manœuvre","ro":"Muncitor necalificat","uk":"Підсобний робітник","hi":"मज़दूर (हेल्पर)","ne":"सहायक मजदुर","bn":"সহকারী শ্রমিক","pt-BR":"Servente de obra"}'),
  ('trades', 'formwork_carpenter', '{"es":"Carpintero encofrador","fr":"Coffreur","ro":"Dulgher cofraje","uk":"Тесля-опалубник","hi":"शटरिंग कारपेंटर","ne":"सटरिङ सिकर्मी","bn":"শাটারিং কাঠমিস্ত্রি","pt-BR":"Carpinteiro de fôrmas"}'),
  ('trades', 'finish_carpenter', '{"es":"Carpintero de acabados","fr":"Menuisier","ro":"Tâmplar","uk":"Столяр","hi":"फिनिशिंग कारपेंटर","ne":"फिनिसिङ सिकर्मी","bn":"ফিনিশিং কাঠমিস্ত্রি","pt-BR":"Marceneiro de obra"}'),
  ('trades', 'electrician', '{"es":"Electricista","fr":"Électricien","ro":"Electrician","uk":"Електрик","hi":"बिजली मिस्त्री","ne":"बिजुली मिस्त्री","bn":"ইলেকট্রিশিয়ান","pt-BR":"Eletricista"}'),
  ('trades', 'plumber', '{"es":"Fontanero","fr":"Plombier","ro":"Instalator","uk":"Сантехнік","hi":"प्लंबर","ne":"प्लम्बर","bn":"প্লাম্বার","pt-BR":"Encanador"}'),
  ('trades', 'painter', '{"es":"Pintor","fr":"Peintre","ro":"Zugrav","uk":"Маляр","hi":"पेंटर","ne":"रङ लगाउने कामदार","bn":"রংমিস্ত্রি","pt-BR":"Pintor"}'),
  ('trades', 'tiler', '{"es":"Alicatador","fr":"Carreleur","ro":"Faianțar","uk":"Плиточник","hi":"टाइल मिस्त्री","ne":"टायल मिस्त्री","bn":"টাইলস মিস্ত্রি","pt-BR":"Azulejista"}'),
  ('trades', 'plasterer', '{"es":"Yesero","fr":"Plâtrier","ro":"Tencuitor","uk":"Штукатур","hi":"प्लास्टर मिस्त्री","ne":"प्लास्टर मिस्त्री","bn":"প্লাস্টার মিস্ত্রি","pt-BR":"Gesseiro"}'),
  ('trades', 'metalworker', '{"es":"Cerrajero","fr":"Serrurier-métallier","ro":"Lăcătuș","uk":"Слюсар","hi":"फैब्रिकेटर (लोहार)","ne":"फलाम मिस्त्री","bn":"লোহার মিস্ত্রি","pt-BR":"Serralheiro"}'),
  ('trades', 'steel_fixer', '{"es":"Ferrallista","fr":"Ferrailleur","ro":"Fierar betonist","uk":"Арматурник","hi":"सरिया बांधने वाला","ne":"छड बाँध्ने कामदार","bn":"রড মিস্ত্রি","pt-BR":"Armador"}'),
  ('trades', 'waterproofer', '{"es":"Impermeabilizador","fr":"Étancheur","ro":"Hidroizolator","uk":"Гідроізолювальник","hi":"वॉटरप्रूफिंग मिस्त्री","ne":"वाटरप्रुफिङ कामदार","bn":"ওয়াটারপ্রুফিং মিস্ত্রি","pt-BR":"Impermeabilizador"}'),
  ('trades', 'machine_operator', '{"es":"Operador de maquinaria","fr":"Conducteur d''engins","ro":"Operator utilaje","uk":"Машиніст будівельної техніки","hi":"मशीन ऑपरेटर","ne":"मेसिन अपरेटर","bn":"মেশিন অপারেটর","pt-BR":"Operador de máquinas"}'),
  ('trades', 'foreman', '{"es":"Encargado de obra","fr":"Chef de chantier","ro":"Șef de șantier","uk":"Виконроб","hi":"साइट सुपरवाइज़र","ne":"साइट सुपरभाइजर","bn":"সাইট সুপারভাইজার","pt-BR":"Mestre de obras"}'),
  ('job_includes', 'accommodation', '{"es":"Alojamiento","fr":"Logement","ro":"Cazare","uk":"Житло","hi":"रहने की जगह","ne":"बस्ने ठाउँ","bn":"থাকার ব্যবস্থা","pt-BR":"Alojamento"}'),
  ('job_includes', 'transport', '{"es":"Transporte","fr":"Transport","ro":"Transport","uk":"Транспорт","hi":"आने-जाने की सुविधा","ne":"यातायात","bn":"যাতায়াত","pt-BR":"Transporte"}'),
  ('job_includes', 'meals', '{"es":"Comidas","fr":"Repas","ro":"Mese","uk":"Харчування","hi":"भोजन","ne":"खाना","bn":"খাবার","pt-BR":"Refeições"}'),
  ('job_includes', 'ppe', '{"es":"EPI (equipo de protección individual)","fr":"EPI (équipements de protection individuelle)","ro":"EIP (echipament individual de protecție)","uk":"ЗІЗ (засоби індивідуального захисту)","hi":"सुरक्षा उपकरण (PPE)","ne":"सुरक्षा सामग्री (PPE)","bn":"সুরক্ষা সরঞ্জাম (PPE)","pt-BR":"EPI (equipamento de proteção individual)"}'),
  ('job_requirements', 'licence_b', '{"es":"Carné de conducir B","fr":"Permis B","ro":"Permis categoria B","uk":"Посвідчення водія кат. B","hi":"ड्राइविंग लाइसेंस B","ne":"सवारी चालक अनुमतिपत्र B","bn":"ড্রাইভিং লাইসেন্স B","pt-BR":"Carteira de motorista B"}'),
  ('job_requirements', 'licence_c', '{"es":"Carné de conducir C","fr":"Permis C","ro":"Permis categoria C","uk":"Посвідчення водія кат. C","hi":"ड्राइविंग लाइसेंस C","ne":"सवारी चालक अनुमतिपत्र C","bn":"ড্রাইভিং লাইসেন্স C","pt-BR":"Carteira de motorista C"}'),
  ('job_requirements', 'safety_training', '{"es":"Formación en seguridad","fr":"Formation à la sécurité","ro":"Instruire SSM","uk":"Навчання з охорони праці","hi":"सुरक्षा प्रशिक्षण","ne":"सुरक्षा तालिम","bn":"নিরাপত্তা প্রশিক্ষণ","pt-BR":"Treinamento de segurança"}'),
  ('job_requirements', 'min_experience', '{"es":"Experiencia mínima","fr":"Expérience minimale","ro":"Experiență minimă","uk":"Мінімальний досвід","hi":"न्यूनतम अनुभव","ne":"न्यूनतम अनुभव","bn":"ন্যূনতম অভিজ্ঞতা","pt-BR":"Experiência mínima"}'),
  ('report_reasons', 'asks_money', '{"es":"Pide dinero","fr":"Demande de l''argent","ro":"Cere bani","uk":"Вимагає гроші","hi":"पैसे मांगते हैं","ne":"पैसा माग्छन्","bn":"টাকা চায়","pt-BR":"Pede dinheiro"}'),
  ('report_reasons', 'asks_documents', '{"es":"Pide documentos personales","fr":"Demande des documents personnels","ro":"Cere documente personale","uk":"Вимагає особисті документи","hi":"निजी दस्तावेज़ मांगते हैं","ne":"व्यक्तिगत कागजात माग्छन्","bn":"ব্যক্তিগত কাগজপত্র চায়","pt-BR":"Pede documentos pessoais"}'),
  ('report_reasons', 'salary_mismatch', '{"es":"Salario distinto del anunciado","fr":"Salaire différent de l''annonce","ro":"Salariu diferit de cel anunțat","uk":"Зарплата не така, як в оголошенні","hi":"बताए गए वेतन से अलग","ne":"भनिएको भन्दा फरक तलब","bn":"বলা বেতনের চেয়ে আলাদা","pt-BR":"Salário diferente do anunciado"}'),
  ('report_reasons', 'no_contract', '{"es":"Sin contrato","fr":"Pas de contrat","ro":"Fără contract","uk":"Без договору","hi":"कोई अनुबंध नहीं","ne":"सम्झौता छैन","bn":"কোনো চুক্তি নেই","pt-BR":"Sem contrato"}'),
  ('report_reasons', 'other', '{"es":"Otro","fr":"Autre","ro":"Altul","uk":"Інше","hi":"अन्य","ne":"अन्य","bn":"অন্য","pt-BR":"Outro"}')
) as t(list_key, key, labels)
where i.list_key = t.list_key and i.key = t.key;
