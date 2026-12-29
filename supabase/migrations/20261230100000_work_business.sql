-- Trabalho, Parte 4: "Recrutar" (empresas e profissionais por conta própria).
--  * plano: grátis = 1 oferta ativa; Pro (construtor com plano Pro, via builder_members) = até 10 ofertas ativas
--    e "Procurar pessoas" (workers_for_offer e convites, no máximo 20 por dia). Quem procura trabalho nunca paga.
--  * interessados sem contactos → "Quero falar" → (a pessoa aceita) → contacto → Contratado / Não avançou;
--  * "Juntar à equipa da obra": só com as duas confirmações e se a empresa tem gestão de obra (gestor de um
--    construtor). Usa a conta da própria pessoa (crew_members.user_id), nunca uma conta técnica nova.

insert into public.settings (key, value) values
  ('work_free_max_offers', '1'), ('work_pro_max_offers', '10'), ('work_invites_per_day', '20')
on conflict (key) do nothing;

create or replace function public.work_setting_int(p_key text, p_default integer)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce((select (value #>> '{}')::integer from public.settings where key = p_key), p_default);
$$;

-- Construtor ligado ao dono do perfil profissional (se houver).
create or replace function public.work_business_builder(p_business_id uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select m.builder_id from public.business_profiles b join public.builder_members m on m.user_id = b.user_id
  where b.id = p_business_id limit 1;
$$;

create or replace function public.work_business_is_pro(p_business_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.is_builder_pro(public.work_business_builder(p_business_id)), false);
$$;

create or replace function public.work_max_offers(p_business_id uuid)
returns integer language sql stable security definer set search_path = public as $$
  select case when public.work_business_is_pro(p_business_id)
              then public.work_setting_int('work_pro_max_offers', 10)
              else public.work_setting_int('work_free_max_offers', 1) end;
$$;

-- O plano de quem chama (para o ecrã): Pro, limite e ofertas ativas, convites de hoje, gestão de obra.
create or replace function public.work_my_plan()
returns table (business_id uuid, is_pro boolean, max_offers integer, active_offers integer,
               invites_today integer, invites_per_day integer, has_site_management boolean)
language sql stable security definer set search_path = public as $$
  select b.id, public.work_business_is_pro(b.id), public.work_max_offers(b.id),
         (select count(*)::integer from public.job_offers o where o.business_id = b.id and o.status in ('published', 'pending_review')),
         (select count(*)::integer from public.job_responses r join public.job_offers o on o.id = r.offer_id
          where o.business_id = b.id and r.origin = 'invite' and r.created_at > now() - interval '1 day'),
         public.work_setting_int('work_invites_per_day', 20),
         coalesce(public.is_builder_manager(public.work_business_builder(b.id)), false)
  from public.business_profiles b where b.user_id = auth.uid();
$$;

-- Limite de ofertas ativas (publicadas ou em revisão) ao publicar.
create or replace function public.job_offers_plan_limit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_work_admin() then return new; end if;
  if new.status in ('published', 'pending_review') and (tg_op = 'INSERT' or old.status not in ('published', 'pending_review')) then
    if (select count(*) from public.job_offers o where o.business_id = new.business_id and o.id <> new.id
          and o.status in ('published', 'pending_review')) >= public.work_max_offers(new.business_id) then
      raise exception 'work.err.planLimit' using detail = public.work_max_offers(new.business_id)::text;
    end if;
  end if;
  return new;
end $$;
create trigger job_offers_plan_limit before insert or update of status on public.job_offers
  for each row execute function public.job_offers_plan_limit();

-- "Procurar pessoas": só no plano Pro (e só o dono da oferta). Mesmas colunas da Parte 2, nunca contactos.
create or replace function public.workers_for_offer(p_offer_id uuid)
returns table (
  worker_id uuid, short_name text, trades jsonb, concelhos text[], whole_district text, available_from date,
  languages text[], driving_licence text, safety_training boolean, positive_references integer, my_response_status text)
language plpgsql stable security definer set search_path = public as $$
declare o public.job_offers;
begin
  select * into o from public.job_offers where id = p_offer_id;
  if o.id is null or not public.owns_offer(p_offer_id) then raise exception 'work.err.forbidden'; end if;
  if not public.work_business_is_pro(o.business_id) then raise exception 'work.err.proOnly'; end if;
  return query
    select w.user_id,
           btrim(split_part(btrim(w.display_name), ' ', 1) || ' ' ||
                 coalesce(nullif(left(split_part(btrim(w.display_name), ' ', 2), 1), '') || '.', '')),
           (select jsonb_agg(jsonb_build_object('key', i.key, 'years', wt.years) order by i.sort_order)
              from public.worker_trades wt join public.catalog_items i on i.id = wt.trade_id where wt.worker_id = w.user_id),
           array(select m2.name from public.worker_areas a join public.municipalities m2 on m2.code = a.concelho_id
                 where a.worker_id = w.user_id order by m2.name),
           (select d.name from public.districts d where d.code = w.whole_district_id),
           w.available_from, w.languages, w.driving_licence, w.safety_training,
           (select count(*)::integer from public.work_references rf where rf.to_user = w.user_id and rf.would_recommend),
           (select r.status from public.job_responses r where r.offer_id = o.id and r.worker_user_id = w.user_id)
    from public.worker_profiles w
    where w.visible
      and w.user_id <> auth.uid()
      and exists (select 1 from public.worker_trades wt join public.job_offer_trades t on t.trade_id = wt.trade_id
                  where wt.worker_id = w.user_id and t.offer_id = o.id)
      and (exists (select 1 from public.worker_areas a where a.worker_id = w.user_id and a.concelho_id = o.concelho_id)
           or w.whole_district_id = (select m.district_code from public.municipalities m where m.code = o.concelho_id))
    order by w.available_from nulls last, w.last_active_at desc;
end $$;

-- "Interessados": as respostas a uma oferta, sem contactos (o contacto só com response_contact, depois de partilhado).
create or replace function public.work_offer_responses(p_offer_id uuid)
returns table (
  response_id uuid, worker_id uuid, short_name text, trades jsonb, concelhos text[], whole_district text,
  available_from date, languages text[], driving_licence text, safety_training boolean, positive_references integer,
  status text, origin text, created_at timestamptz, contact_shared_at timestamptz, hired_at timestamptz,
  hired_confirmed_at timestamptz, in_crew boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.owns_offer(p_offer_id) then raise exception 'work.err.forbidden'; end if;
  return query
    select r.id, w.user_id,
           btrim(split_part(btrim(w.display_name), ' ', 1) || ' ' ||
                 coalesce(nullif(left(split_part(btrim(w.display_name), ' ', 2), 1), '') || '.', '')),
           (select jsonb_agg(jsonb_build_object('key', i.key, 'years', wt.years) order by i.sort_order)
              from public.worker_trades wt join public.catalog_items i on i.id = wt.trade_id where wt.worker_id = w.user_id),
           array(select m2.name from public.worker_areas a join public.municipalities m2 on m2.code = a.concelho_id
                 where a.worker_id = w.user_id order by m2.name),
           (select d.name from public.districts d where d.code = w.whole_district_id),
           w.available_from, w.languages, w.driving_licence, w.safety_training,
           (select count(*)::integer from public.work_references rf where rf.to_user = w.user_id and rf.would_recommend),
           r.status, r.origin, r.created_at, r.contact_shared_at, r.hired_at, r.hired_confirmed_by_worker_at,
           exists (select 1 from public.crew_members c where c.user_id = w.user_id)
    from public.job_responses r join public.worker_profiles w on w.user_id = r.worker_user_id
    where r.offer_id = p_offer_id and r.status <> 'withdrawn'
    order by r.created_at desc;
end $$;

create or replace function public.work_owned_response(p_response_id uuid)
returns public.job_responses language plpgsql stable security definer set search_path = public as $$
declare r public.job_responses;
begin
  select * into r from public.job_responses where id = p_response_id;
  if r.id is null or not public.owns_offer(r.offer_id) then raise exception 'work.err.forbidden'; end if;
  return r;
end $$;

-- "Quero falar": pede à pessoa para partilhar o telemóvel.
create or replace function public.work_request_contact(p_response_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r public.job_responses := public.work_owned_response(p_response_id);
begin
  update public.job_responses set status = 'contact_requested' where id = r.id and status = 'new';
  if not found then raise exception 'work.err.responseClosed'; end if;
end $$;

-- Depois do contacto: Contratado (a pessoa confirma depois) ou Não avançou.
create or replace function public.work_set_outcome(p_response_id uuid, p_outcome text)
returns void language plpgsql security definer set search_path = public as $$
declare r public.job_responses := public.work_owned_response(p_response_id);
begin
  if p_outcome = 'hired' then
    update public.job_responses set status = 'hired', hired_at = now() where id = r.id and status = 'contact_shared';
  elsif p_outcome = 'not_selected' then
    update public.job_responses set status = 'not_selected' where id = r.id and status in ('new', 'contact_requested', 'contact_shared');
  else
    raise exception 'work.err.invalid';
  end if;
  if not found then raise exception 'work.err.responseClosed'; end if;
end $$;

-- "Convidar" (Pro): a pessoa tem de aparecer em "Procurar pessoas" para esta oferta; no máximo 20 por dia.
create or replace function public.work_invite(p_offer_id uuid, p_worker_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare o public.job_offers; v_id uuid;
begin
  select * into o from public.job_offers where id = p_offer_id;
  if o.id is null or not public.owns_offer(p_offer_id) then raise exception 'work.err.forbidden'; end if;
  if o.status <> 'published' then raise exception 'work.err.offerClosed'; end if;
  if not exists (select 1 from public.workers_for_offer(p_offer_id) w where w.worker_id = p_worker_id) then
    raise exception 'work.err.forbidden';
  end if;
  if exists (select 1 from public.job_responses where offer_id = p_offer_id and worker_user_id = p_worker_id) then
    raise exception 'work.err.alreadyInvited';
  end if;
  if (select count(*) from public.job_responses r join public.job_offers x on x.id = r.offer_id
      where x.business_id = o.business_id and r.origin = 'invite' and r.created_at > now() - interval '1 day')
     >= public.work_setting_int('work_invites_per_day', 20) then
    raise exception 'work.err.inviteLimit';
  end if;
  insert into public.job_responses (offer_id, worker_user_id, origin) values (p_offer_id, p_worker_id, 'invite')
  returning id into v_id;
  return v_id;
end $$;

-- "Juntar à equipa da obra": contratação confirmada pelos dois lados e gestão de obra do construtor da empresa.
create or replace function public.work_join_crew(p_response_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  r public.job_responses := public.work_owned_response(p_response_id);
  v_builder uuid := public.work_business_builder((select business_id from public.job_offers where id = r.offer_id));
  v_id uuid;
begin
  if r.status <> 'hired' or r.hired_confirmed_by_worker_at is null then raise exception 'work.err.notConfirmed'; end if;
  if v_builder is null or not public.is_builder_manager(v_builder) then raise exception 'work.err.noSiteManagement'; end if;
  if exists (select 1 from public.crew_members where user_id = r.worker_user_id) then raise exception 'work.err.alreadyCrew'; end if;
  if exists (select 1 from public.user_area_roles where user_id = r.worker_user_id and area = 'build') then
    raise exception 'work.err.hasBuildRole';
  end if;
  if not public.is_builder_pro(v_builder)
     and (select count(*) from public.crew_members where builder_id = v_builder and active)
         >= coalesce((public.plan_settings() ->> 'freeMaxCrew')::int, 3) then
    raise exception 'plan.err.limitCrew';
  end if;
  insert into public.crew_members (builder_id, user_id, name)
  values (v_builder, r.worker_user_id, left((select display_name from public.worker_profiles where user_id = r.worker_user_id), 80))
  returning id into v_id;
  insert into public.user_area_roles (user_id, area, role) values (r.worker_user_id, 'build', 'site_worker');
  insert into public.audit_log (actor_id, action, entity, entity_id, after)
  values (auth.uid(), 'work:join_crew', 'crew_members', v_id, jsonb_build_object('response_id', r.id, 'builder_id', v_builder));
  perform public.notify(r.worker_user_id, 'notif.workJoinedCrew', jsonb_build_object('company',
    (select b.legal_name from public.job_offers o join public.business_profiles b on b.id = o.business_id where o.id = r.offer_id)),
    '/construir');
  return v_id;
end $$;

revoke execute on function public.work_setting_int(text, integer), public.work_business_builder(uuid),
  public.work_owned_response(uuid) from public, anon, authenticated;
revoke execute on function public.work_business_is_pro(uuid), public.work_max_offers(uuid), public.work_my_plan(),
  public.work_offer_responses(uuid), public.work_request_contact(uuid), public.work_set_outcome(uuid, text),
  public.work_invite(uuid, uuid), public.work_join_crew(uuid) from public, anon;
grant execute on function public.work_business_is_pro(uuid), public.work_max_offers(uuid), public.work_my_plan(),
  public.work_offer_responses(uuid), public.work_request_contact(uuid), public.work_set_outcome(uuid, text),
  public.work_invite(uuid, uuid), public.work_join_crew(uuid) to authenticated;

-- O dono lê as suas ofertas pela ligação ao perfil (owns_offer não vê a linha acabada de inserir em INSERT … RETURNING).
create policy "dono lê as suas ofertas" on public.job_offers for select to authenticated
  using (exists (select 1 from public.business_profiles b where b.id = business_id and b.user_id = auth.uid()));
