-- Backoffice de Serviços, Novas contas (as duas áreas), Utilizadores e acessos e Receita Serviços
-- (protótipo: V.*_admin_registos, V.serv_admin_*, V.casa_admin_acessos; docs/08 fluxos 2, 6, 7 e 8).
--
-- As decisões vivem em funções security definer que verificam o papel de quem chama (auth.uid()):
--   decide_account_request, verify_professional, resolve_complaint, decide_area_access_request,
--   set_area_role, log_impersonation.
-- Tudo fica em audit_log (triggers já existentes + os desta migração). Os emails ficam na fila email_outbox.
-- Erros devolvidos como chaves de i18n (admin.err.*).

-- ---------------------------------------------------------------------------
-- Fila de emails (o envio por um fornecedor chega com o doc 06; até lá ficam 'queued')
-- ---------------------------------------------------------------------------
create table public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete cascade,
  to_email text not null,
  template text not null check (template in (
    'account_approved', 'account_info', 'account_rejected', 'complaint_resolved',
    'area_access_approved', 'area_access_rejected')),
  params jsonb not null default '{}'::jsonb,
  status text not null default 'queued' check (status in ('queued', 'sent', 'failed')),
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index email_outbox_status on public.email_outbox (status, created_at);
alter table public.email_outbox enable row level security;
create policy "ver os próprios emails ou ser Direção" on public.email_outbox for select to authenticated
  using (user_id = auth.uid() or public.is_superadmin());
-- Sem insert/update para utilizadores: só as funções abaixo (e o futuro serviço de envio, com a service role).

create or replace function public.queue_email(p_user_id uuid, p_template text, p_params jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_email text;
begin
  select email into v_email from public.profiles where id = p_user_id;
  if v_email is null then return; end if;
  insert into public.email_outbox (user_id, to_email, template, params) values (p_user_id, v_email, p_template, coalesce(p_params, '{}'));
end $$;
revoke execute on function public.queue_email(uuid, text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Pedidos de conta: pontos confirmados, papel atribuído e motivo de recusa
-- ---------------------------------------------------------------------------
alter table public.account_requests
  add column checklist text[] not null default '{}',
  add column granted_role text,
  add column reject_reason_key text check (reject_reason_key in (
    'invalid_documents', 'licence_invalid', 'no_tax_activity', 'no_insurance', 'builder_link'));

-- RCHK do protótipo (igual a ACCOUNT_CHECKLIST em packages/shared/src/registration.ts)
create or replace function public.account_checklist(p_type text)
returns text[] language sql immutable as $$
  select case p_type
    when 'professional' then array['identity', 'tax_activity', 'liability_insurance', 'profession_matches']
    when 'builder'      then array['impic_valid', 'impic_class', 'company_nif', 'liability_insurance']
    when 'inspector'    then array['order_active', 'no_builder_link', 'professional_liability_insurance']
    else array['contacts_confirmed']
  end;
$$;

create or replace function public.area_roles(p_area text)
returns text[] language sql immutable as $$
  select case p_area
    when 'build' then array['family', 'mediator', 'builder', 'inspector', 'admin']
    when 'services' then array['client', 'professional', 'admin']
  end;
$$;

-- Dá (ou troca) o papel de uma pessoa numa área e cria a ficha de que o papel precisa.
-- Interna: chamada só pelas funções de decisão, que já verificaram quem decide.
create or replace function public.grant_area_role(p_user_id uuid, p_area text, p_role text, p_data jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_profile public.profiles;
  v_pro uuid;
  v_builder uuid;
  v_cat text;
begin
  if not (p_role = any (public.area_roles(p_area))) then raise exception 'admin.err.role'; end if;
  select * into v_profile from public.profiles where id = p_user_id;

  insert into public.user_area_roles (user_id, area, role) values (p_user_id, p_area, p_role)
  on conflict (user_id, area) do update set role = excluded.role;

  -- Profissional: ficha pendente, que vai para a fila de Verificação de profissionais
  if p_role = 'professional' and not exists (select 1 from public.professional_members where user_id = p_user_id) then
    v_cat := coalesce(nullif(p_data ->> 'profession', ''), 'handyman');
    if not exists (select 1 from public.service_categories where key = v_cat) then v_cat := 'handyman'; end if;
    insert into public.professionals (name, category_key, municipality, district, hourly_rate_cents, status)
    values (v_profile.name, v_cat, coalesce(nullif(p_data ->> 'municipality', ''), v_profile.district, 'Leiria'),
            coalesce(v_profile.district, 'Leiria'), 0, 'pending')
    returning id into v_pro;
    insert into public.professional_members (professional_id, user_id) values (v_pro, p_user_id);
  end if;

  -- Construtor: empresa pendente (a verificação de construtores é do backoffice de Construir)
  if p_role = 'builder' and not exists (select 1 from public.builder_members where user_id = p_user_id) then
    insert into public.builders (trading_name, nif, municipality, district, price_min_m2_cents, price_max_m2_cents, status)
    values (coalesce(nullif(p_data ->> 'company', ''), v_profile.name), nullif(p_data ->> 'nif', ''),
            coalesce(nullif(p_data ->> 'municipality', ''), v_profile.district, 'Leiria'),
            coalesce(v_profile.district, 'Leiria'), 100000, 130000, 'pending')
    returning id into v_builder;
    insert into public.builder_members (builder_id, user_id) values (v_builder, p_user_id);
  end if;
end $$;
revoke execute on function public.grant_area_role(uuid, text, text, jsonb) from public, anon, authenticated;

/**
 * Novas contas: Aprovar conta | Pedir informação | Recusar (regAprovar, regInfo, regRecusar).
 * Admin da área do pedido ou Direção; nunca o próprio pedido; só pedidos por validar ou à espera de informação.
 * Aprovar exige todos os pontos da verificação; só a Direção pode atribuir o papel de administração.
 */
create or replace function public.decide_account_request(
  p_request_id uuid, p_decision text, p_role text default null, p_checks text[] default '{}',
  p_message text default null, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r public.account_requests;
  v_role text;
begin
  select * into r from public.account_requests where id = p_request_id for update;
  if not found then raise exception 'admin.err.notFound'; end if;
  if not public.is_area_admin(r.area) then raise exception 'admin.err.forbidden'; end if;
  if r.user_id = auth.uid() then raise exception 'admin.err.self'; end if;
  if r.status not in ('pending', 'info') then raise exception 'admin.err.decided'; end if;

  if p_decision = 'approve' then
    if not (public.account_checklist(r.requested_type) <@ coalesce(p_checks, '{}')) then
      raise exception 'admin.err.checklist';
    end if;
    v_role := coalesce(nullif(p_role, ''), r.requested_role);
    if not (v_role = any (public.area_roles(r.area))) then raise exception 'admin.err.role'; end if;
    if v_role = 'admin' and not public.is_superadmin() then raise exception 'admin.err.adminRole'; end if;
    perform public.grant_area_role(r.user_id, r.area, v_role, r.data);
    update public.account_requests
      set status = 'approved', granted_role = v_role, checklist = p_checks
      where id = r.id;
    perform public.queue_email(r.user_id, 'account_approved', jsonb_build_object('area', r.area, 'role', v_role));

  elsif p_decision = 'info' then
    if p_message is null or length(trim(p_message)) = 0 or length(p_message) > 1000 then
      raise exception 'admin.err.message';
    end if;
    update public.account_requests
      set status = 'info', admin_message = trim(p_message), checklist = coalesce(p_checks, '{}')
      where id = r.id;
    perform public.queue_email(r.user_id, 'account_info', jsonb_build_object('message', trim(p_message)));

  elsif p_decision = 'reject' then
    if p_reason is null or p_reason not in ('invalid_documents', 'licence_invalid', 'no_tax_activity', 'no_insurance', 'builder_link') then
      raise exception 'admin.err.reason';
    end if;
    if p_message is not null and length(p_message) > 1000 then raise exception 'admin.err.message'; end if;
    update public.account_requests
      set status = 'rejected', reject_reason_key = p_reason, reject_reason = nullif(trim(coalesce(p_message, '')), '')
      where id = r.id;
    perform public.queue_email(r.user_id, 'account_rejected',
      jsonb_build_object('reason', p_reason, 'note', nullif(trim(coalesce(p_message, '')), '')));
  else
    raise exception 'admin.err.invalid';
  end if;

  return jsonb_build_object('id', r.id, 'status', (select status from public.account_requests where id = r.id));
end $$;

-- ---------------------------------------------------------------------------
-- Verificação de profissionais (V.serv_admin_profs → aprovarP)
-- ---------------------------------------------------------------------------
create or replace function public.verify_professional(p_professional_id uuid, p_checks text[])
returns void language plpgsql security definer set search_path = public as $$
declare v_status text;
begin
  if not public.is_area_admin('services') then raise exception 'admin.err.forbidden'; end if;
  if exists (select 1 from public.professional_members where professional_id = p_professional_id and user_id = auth.uid()) then
    raise exception 'admin.err.self';
  end if;
  select status into v_status from public.professionals where id = p_professional_id for update;
  if not found then raise exception 'admin.err.notFound'; end if;
  if v_status <> 'pending' then raise exception 'admin.err.decided'; end if;
  if not (array['identity', 'tax_activity', 'liability_insurance', 'certification'] <@ coalesce(p_checks, '{}')) then
    raise exception 'admin.err.checklist';
  end if;
  perform set_config('app.internal', 'on', true);
  update public.professionals set status = 'active', rating = 0 where id = p_professional_id;
  perform set_config('app.internal', 'off', true);
end $$;

-- ---------------------------------------------------------------------------
-- Reclamações (V.serv_admin_reclamacoes → rRes): Ativar garantia | Reembolsar
-- ---------------------------------------------------------------------------
create sequence if not exists public.complaint_ref_seq start 12;
alter table public.complaints
  add column ref text not null unique default 'Q-' || nextval('public.complaint_ref_seq'),
  add column resolved_by uuid references public.profiles (id),
  add column resolved_at timestamptz;

create or replace function public.resolve_complaint(p_complaint_id uuid, p_resolution text)
returns void language plpgsql security definer set search_path = public as $$
declare c public.complaints;
begin
  if not public.is_area_admin('services') then raise exception 'admin.err.forbidden'; end if;
  if p_resolution not in ('guarantee', 'refund') then raise exception 'admin.err.invalid'; end if;
  select * into c from public.complaints where id = p_complaint_id for update;
  if not found then raise exception 'admin.err.notFound'; end if;
  if c.status <> 'open' then raise exception 'admin.err.decided'; end if;
  update public.complaints
    set status = 'resolved', resolution = p_resolution, resolved_by = auth.uid(), resolved_at = now()
    where id = c.id;
  perform public.queue_email(c.client_id, 'complaint_resolved', jsonb_build_object('ref', c.ref, 'resolution', p_resolution));
end $$;

-- ---------------------------------------------------------------------------
-- Utilizadores e acessos (só Direção)
-- ---------------------------------------------------------------------------
-- Pedidos de acesso: aprovar (com o papel escolhido) ou recusar
create or replace function public.decide_area_access_request(p_request_id uuid, p_decision text, p_role text default null)
returns void language plpgsql security definer set search_path = public as $$
declare r public.area_access_requests;
begin
  if not public.is_superadmin() then raise exception 'admin.err.forbidden'; end if;
  select * into r from public.area_access_requests where id = p_request_id for update;
  if not found then raise exception 'admin.err.notFound'; end if;
  if r.user_id = auth.uid() then raise exception 'admin.err.self'; end if;
  if r.status <> 'pending' then raise exception 'admin.err.decided'; end if;
  if p_decision = 'approve' then
    if p_role is null or not (p_role = any (public.area_roles(r.area))) then raise exception 'admin.err.role'; end if;
    perform public.grant_area_role(r.user_id, r.area, p_role, '{}'::jsonb);
    update public.area_access_requests set status = 'approved', decided_by = auth.uid(), decided_at = now() where id = r.id;
    perform public.queue_email(r.user_id, 'area_access_approved', jsonb_build_object('area', r.area, 'role', p_role));
  elsif p_decision = 'reject' then
    update public.area_access_requests set status = 'rejected', decided_by = auth.uid(), decided_at = now() where id = r.id;
    perform public.queue_email(r.user_id, 'area_access_rejected', jsonb_build_object('area', r.area));
  else
    raise exception 'admin.err.invalid';
  end if;
end $$;

-- Seletor da tabela de acessos: papel numa área (null = Sem acesso). Fecha o pedido de acesso em aberto, se houver.
create or replace function public.set_area_role(p_user_id uuid, p_area text, p_role text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_superadmin() then raise exception 'admin.err.forbidden'; end if;
  if p_user_id = auth.uid() then raise exception 'admin.err.self'; end if;
  if p_area not in ('build', 'services') then raise exception 'admin.err.invalid'; end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then raise exception 'admin.err.notFound'; end if;
  if p_role is null or p_role = '' then
    delete from public.user_area_roles where user_id = p_user_id and area = p_area;
  else
    perform public.grant_area_role(p_user_id, p_area, p_role, '{}'::jsonb);
    update public.area_access_requests set status = 'approved', decided_by = auth.uid(), decided_at = now()
      where user_id = p_user_id and area = p_area and status = 'pending';
  end if;
end $$;

-- "Entrar como" (só local/staging; a sessão é criada pelo servidor). Esta função valida e regista quem entrou como quem.
create or replace function public.log_impersonation(p_target_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v_email text;
begin
  if not public.is_superadmin() then raise exception 'admin.err.forbidden'; end if;
  if p_target_id = auth.uid() then raise exception 'admin.err.self'; end if;
  select email into v_email from public.profiles where id = p_target_id;
  if v_email is null then raise exception 'admin.err.notFound'; end if;
  insert into public.audit_log (actor_id, action, entity, entity_id, after)
  values (auth.uid(), 'impersonate', 'profiles', p_target_id, jsonb_build_object('email', v_email));
  return v_email;
end $$;

-- Utilizadores com os papéis, para a tabela de acessos (só Direção)
create or replace function public.admin_users()
returns table (id uuid, name text, email text, is_superadmin boolean, build_role text, services_role text)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, p.email, p.is_superadmin,
         (select role from public.user_area_roles where user_id = p.id and area = 'build'),
         (select role from public.user_area_roles where user_id = p.id and area = 'services')
  from public.profiles p
  where public.is_superadmin()
  order by p.name;
$$;

-- ---------------------------------------------------------------------------
-- Receita Serviços: hipóteses editáveis pela Direção (percentagens e preços continuam em fees e plans)
-- ---------------------------------------------------------------------------
insert into public.settings (key, value) values
  ('services_revenue', '{"paidJobsPerMonth":1800,"avgTicketCents":9500,"proSubscribers":38,"casaTranquilaSubscribers":210}')
on conflict (key) do nothing;

create or replace function public.audit_settings()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
  values (auth.uid(), 'update:' || new.key, 'settings', null, to_jsonb(old.value), to_jsonb(new.value));
  new.updated_at := now();
  return new;
end $$;
create trigger settings_audit before update on public.settings
  for each row when (old.value is distinct from new.value)
  execute function public.audit_settings();

-- ---------------------------------------------------------------------------
-- Permissões das funções
-- ---------------------------------------------------------------------------
revoke execute on function public.decide_account_request(uuid, text, text, text[], text, text) from public, anon;
revoke execute on function public.verify_professional(uuid, text[]) from public, anon;
revoke execute on function public.resolve_complaint(uuid, text) from public, anon;
revoke execute on function public.decide_area_access_request(uuid, text, text) from public, anon;
revoke execute on function public.set_area_role(uuid, text, text) from public, anon;
revoke execute on function public.log_impersonation(uuid) from public, anon;
revoke execute on function public.admin_users() from public, anon;
grant execute on function public.decide_account_request(uuid, text, text, text[], text, text) to authenticated;
grant execute on function public.verify_professional(uuid, text[]) to authenticated;
grant execute on function public.resolve_complaint(uuid, text) to authenticated;
grant execute on function public.decide_area_access_request(uuid, text, text) to authenticated;
grant execute on function public.set_area_role(uuid, text, text) to authenticated;
grant execute on function public.log_impersonation(uuid) to authenticated;
grant execute on function public.admin_users() to authenticated;

-- Novas contas e acessos atualizam-se sozinhos no backoffice
alter publication supabase_realtime add table public.account_requests, public.area_access_requests;
