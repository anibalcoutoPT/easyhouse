-- Casa Garantida, fiscal e mediadora (Etapa 5; protótipo: V.casa_familia_obra, V.casa_familia_mediadora,
-- V.casa_mediador_*, V.casa_fiscal_*, bloco Casa Garantida de V.casa_construtor_painel; docs/08 fluxos 4 e 5).
--
-- Completa as tabelas da Etapa 4 (projects, project_stages, family_messages, families, appointments) e cria
-- inspections, escrow_movements (SIMULADO: não retém dinheiro real) e support_cases.
--
-- Toda a escrita passa por funções security definer que verificam quem chama (auth.uid()):
--   request_inspection, approve_stage, request_corrections, open_sos_case, send_mediator_message,
--   mark_family_messages_read, mark_mediator_messages_read, create_family_task, advance_family_stage,
--   clear_family_alert.
-- Fluxo: Pedir vistoria → fiscal Aprovar / Pedir correções → etapa paga (libertação, taxa de sucesso, mediação)
-- → etapa seguinte em curso → mensagem automática da mediadora → receita (escrow_movements fee_*).
-- Erros devolvidos como chaves de i18n (build.err.*).

-- ---------------------------------------------------------------------------
-- Completar tabelas existentes
-- ---------------------------------------------------------------------------
-- Fiscal atribuída à obra ("obras atribuídas" na matriz de acessos).
alter table public.projects add column inspector_id uuid references public.profiles (id);
create index projects_inspector on public.projects (inspector_id);

-- Mensagens geradas pela plataforma (mensagem automática, SOS): traduzidas na interface com body_key/body_params.
-- `body` guarda o texto livre (ou a própria chave, quando não há texto).
alter table public.family_messages
  add column body_key text check (body_key is null or body_key ~ '^build\.auto\.[A-Za-z]+$'),
  add column body_params jsonb;

-- Alerta e próxima ação definidos pela plataforma (chaves de i18n). Os textos livres continuam a valer.
alter table public.families
  add column alert_key text check (alert_key is null or alert_key ~ '^build\.alert\.[A-Za-z]+$'),
  add column next_action_key text check (next_action_key is null or next_action_key ~ '^build\.next\.[A-Za-z]+$'),
  add column next_action_params jsonb;

-- ---------------------------------------------------------------------------
-- Horas úteis (SOS: contacto em 4 h úteis; vistoria até 3 dias úteis). Segunda a sexta, 9h–18h, Lisboa.
-- ---------------------------------------------------------------------------
create or replace function public.add_business_hours(p_from timestamptz, p_hours numeric)
returns timestamptz language plpgsql immutable set search_path = public as $$
declare
  t timestamp := p_from at time zone 'Europe/Lisbon';
  remaining interval := make_interval(secs => p_hours * 3600);
  avail interval;
  dow integer;
begin
  loop
    dow := extract(isodow from t);
    if dow >= 6 then
      t := date_trunc('day', t) + make_interval(days => 8 - dow) + time '09:00';
      continue;
    end if;
    if t::time < time '09:00' then
      t := date_trunc('day', t) + time '09:00';
    elsif t::time >= time '18:00' then
      t := date_trunc('day', t) + interval '1 day' + time '09:00';
      continue;
    end if;
    avail := (date_trunc('day', t) + time '18:00') - t;
    if remaining <= avail then
      return (t + remaining) at time zone 'Europe/Lisbon';
    end if;
    remaining := remaining - avail;
    t := date_trunc('day', t) + interval '1 day' + time '09:00';
  end loop;
end $$;

-- Pontos da checklist de cada etapa (CHECK do protótipo; chaves em @easyhouse/shared STAGE_CHECKLIST).
create or replace function public.stage_checklist_size(p_ord integer)
returns integer language sql immutable as $$
  select (array[3, 3, 3, 4, 3, 3, 3])[p_ord];
$$;

-- ---------------------------------------------------------------------------
-- Tabelas novas
-- ---------------------------------------------------------------------------
create table public.inspections (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  stage_id uuid not null references public.project_stages (id) on delete cascade,
  inspector_id uuid references public.profiles (id),
  requested_by uuid references public.profiles (id),
  requested_at timestamptz not null default now(),
  visit_due_at timestamptz not null,
  status text not null default 'requested' check (status in ('requested', 'approved', 'corrections')),
  checklist jsonb not null default '[]'::jsonb check (jsonb_typeof(checklist) = 'array'),
  assessment text check (assessment is null or length(assessment) <= 4000),
  photos text[] not null default '{}',
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'requested') = (decided_at is null))
);
create unique index inspections_one_open on public.inspections (stage_id) where status = 'requested';
create index inspections_project on public.inspections (project_id, requested_at desc);
create index inspections_inspector on public.inspections (inspector_id, status);
create trigger inspections_updated_at before update on public.inspections
  for each row execute function public.set_updated_at();

-- Caução SIMULADA (doc 06): depósitos, libertações ao construtor e taxas da plataforma. Sem dinheiro real.
create table public.escrow_movements (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  stage_id uuid references public.project_stages (id) on delete cascade,
  inspection_id uuid references public.inspections (id),
  type text not null check (type in ('deposit', 'release', 'fee_success', 'fee_mediation_award', 'fee_mediation_handover')),
  amount_cents bigint not null check (amount_cents > 0),
  created_at timestamptz not null default now()
);
create index escrow_movements_project on public.escrow_movements (project_id, created_at);

create sequence if not exists public.support_case_ref_seq start 101;
create table public.support_cases (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique default ('S-' || nextval('public.support_case_ref_seq')),
  area text not null check (area in ('build', 'services')),
  origin text not null check (origin in ('ai', 'sos', 'contact', 'access')),
  user_id uuid references public.profiles (id),
  family_id uuid references public.families (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  body text not null check (length(trim(body)) > 0 and length(body) <= 4000),
  contact_due_at timestamptz,
  resolution_due_at timestamptz,
  status text not null default 'open' check (status in ('open', 'resolved')),
  resolved_by uuid references public.profiles (id),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index support_cases_area on public.support_cases (area, status, created_at desc);
create index support_cases_family on public.support_cases (family_id);
create trigger support_cases_updated_at before update on public.support_cases
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Funções de acesso
-- ---------------------------------------------------------------------------
create or replace function public.is_project_inspector(p_project_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.projects where id = p_project_id and inspector_id = auth.uid())
     and public.has_role('build', array['inspector']);
$$;

-- Família, a sua mediadora, o construtor da obra, a fiscal atribuída; admin de Construir e Direção.
create or replace function public.can_see_project(p_project_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.projects p
    where p.id = p_project_id
      and (public.can_see_family(p.family_id) or public.is_builder_member(p.builder_id)
           or public.is_project_inspector(p.id))
  );
$$;

create or replace function public.can_see_project_folder(p_folder text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.projects p where p.id::text = p_folder and public.can_see_project(p.id));
$$;

-- Fotos da vistoria: só a fiscal atribuída, só enquanto a vistoria está pedida. Caminho <project>/<inspection>/...
create or replace function public.can_upload_inspection_photo(p_project text, p_inspection text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.inspections i
    where i.id::text = p_inspection and i.project_id::text = p_project
      and i.status = 'requested' and i.inspector_id = auth.uid()
      and public.has_role('build', array['inspector'])
  );
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.inspections enable row level security;
alter table public.escrow_movements enable row level security;
alter table public.support_cases enable row level security;

-- Obras e etapas passam a ser visíveis também para a fiscal atribuída.
drop policy "ler obras" on public.projects;
create policy "ler obras" on public.projects for select to authenticated using (public.can_see_project(id));
drop policy "ler etapas" on public.project_stages;
create policy "ler etapas" on public.project_stages for select to authenticated using (public.can_see_project(project_id));

-- Vistorias: quem vê a obra lê; criar/decidir só pelas funções (construtor pede, fiscal atribuída decide).
create policy "ler vistorias" on public.inspections for select to authenticated using (public.can_see_project(project_id));

-- Caução simulada: só leitura (quem vê a obra); escrita só por approve_stage.
create policy "ler movimentos da caução" on public.escrow_movements for select to authenticated
  using (public.can_see_project(project_id));

-- Casos de apoio: quem o abriu, a família e a sua mediadora; o admin da área gere.
create policy "ler casos de apoio" on public.support_cases for select to authenticated using (
  user_id = auth.uid()
  or (family_id is not null and public.can_see_family(family_id))
  or public.is_area_admin(area)
);
create policy "admin da área gere casos" on public.support_cases for update to authenticated
  using (public.is_area_admin(area)) with check (public.is_area_admin(area));

-- A mediadora não muda a mediadora nem o nome da família (só o admin).
create or replace function public.families_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_area_admin('build') or auth.uid() is null then return new; end if;
  if new.mediator_id is distinct from old.mediator_id or new.name is distinct from old.name then
    raise exception 'build.err.forbiddenField';
  end if;
  return new;
end $$;
create trigger families_guard before update on public.families
  for each row execute function public.families_guard();

-- ---------------------------------------------------------------------------
-- Auditoria (pagamentos, aprovações e casos)
-- ---------------------------------------------------------------------------
create trigger inspections_audit_insert after insert on public.inspections
  for each row execute function public.audit_build();
create trigger inspections_audit_status after update of status on public.inspections
  for each row execute function public.audit_build();
create trigger escrow_movements_audit after insert on public.escrow_movements
  for each row execute function public.audit_build();
create trigger support_cases_audit_insert after insert on public.support_cases
  for each row execute function public.audit_build();
create trigger support_cases_audit_status after update of status on public.support_cases
  for each row execute function public.audit_build();
create trigger project_stages_audit after update of status on public.project_stages
  for each row execute function public.audit_build();
create trigger families_audit after update of stage, alert, alert_key on public.families
  for each row execute function public.audit_build();

-- ---------------------------------------------------------------------------
-- Construtor: Pedir vistoria (pedirVist)
-- ---------------------------------------------------------------------------
create or replace function public.request_inspection(p_stage_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_stage public.project_stages; v_project public.projects; v_id uuid;
begin
  select * into v_stage from public.project_stages where id = p_stage_id for update;
  select * into v_project from public.projects where id = v_stage.project_id;
  if v_stage.id is null or not public.is_builder_member(v_project.builder_id)
     or not public.has_role('build', array['builder']) then
    raise exception 'build.err.notFound';
  end if;
  if v_stage.status not in ('in_progress', 'corrections')
     or exists (select 1 from public.project_stages where project_id = v_stage.project_id and ord < v_stage.ord and status <> 'paid') then
    raise exception 'build.err.stageNotReady';
  end if;
  if v_project.inspector_id is null then raise exception 'build.err.noInspector'; end if;

  update public.project_stages set status = 'inspection' where id = v_stage.id;
  insert into public.inspections (project_id, stage_id, inspector_id, requested_by, visit_due_at)
  values (v_project.id, v_stage.id, v_project.inspector_id, auth.uid(), public.add_business_hours(now(), 27))
  returning id into v_id;
  return v_id;
end $$;

-- ---------------------------------------------------------------------------
-- Fiscal: decidir a vistoria (vAprovar / vCorr)
-- ---------------------------------------------------------------------------
-- Valida e fecha a vistoria; devolve a vistoria antes de fechar. Comum a aprovar e pedir correções.
create or replace function public.close_inspection(
  p_inspection_id uuid, p_status text, p_checklist jsonb, p_assessment text, p_photos text[]
) returns public.inspections language plpgsql security definer set search_path = public as $$
declare v_insp public.inspections; v_ord integer; v_photo text;
begin
  select * into v_insp from public.inspections where id = p_inspection_id for update;
  if v_insp.id is null or v_insp.inspector_id is distinct from auth.uid()
     or not public.has_role('build', array['inspector']) then
    raise exception 'build.err.notFound';
  end if;
  if v_insp.status <> 'requested' then raise exception 'build.err.alreadyDecided'; end if;
  select ord into v_ord from public.project_stages where id = v_insp.stage_id;

  if p_checklist is null or jsonb_typeof(p_checklist) <> 'array'
     or jsonb_array_length(p_checklist) <> public.stage_checklist_size(v_ord)
     or exists (select 1 from jsonb_array_elements(p_checklist) e where jsonb_typeof(e) <> 'boolean') then
    raise exception 'build.err.invalid';
  end if;
  if p_status = 'approved' and exists (select 1 from jsonb_array_elements(p_checklist) e where e = 'false'::jsonb) then
    raise exception 'build.err.checklist';
  end if;
  if p_assessment is null or length(trim(p_assessment)) = 0 or length(p_assessment) > 4000 then
    raise exception 'build.err.assessment';
  end if;
  foreach v_photo in array coalesce(p_photos, '{}') loop
    if v_photo not like v_insp.project_id::text || '/' || v_insp.id::text || '/%' then
      raise exception 'build.err.invalid';
    end if;
  end loop;
  if coalesce(array_length(p_photos, 1), 0) > 20 then raise exception 'build.err.invalid'; end if;

  update public.inspections
  set status = p_status, checklist = p_checklist, assessment = trim(p_assessment),
      photos = coalesce(p_photos, '{}'), decided_at = now()
  where id = v_insp.id;
  return v_insp;
end $$;
revoke execute on function public.close_inspection(uuid, text, jsonb, text, text[]) from public, anon, authenticated;

-- Aprovar etapa: etapa paga, libertação ao construtor menos a taxa de sucesso, mediação (50 % na etapa 1,
-- 50 % na etapa 7), depósito da etapa seguinte, mensagem automática da mediadora. Tudo numa transação.
-- Os valores seguem stageFees/mediationFee de @easyhouse/shared (stageApprovalMovements), com as % do contrato.
create or replace function public.approve_stage(
  p_inspection_id uuid, p_checklist jsonb, p_assessment text, p_photos text[] default '{}'
) returns bigint language plpgsql security definer set search_path = public as $$
declare
  v_insp public.inspections;
  v_stage public.project_stages;
  v_project public.projects;
  v_family public.families;
  v_next public.project_stages;
  v_amount bigint; v_success bigint; v_med_total bigint; v_med_award bigint;
begin
  v_insp := public.close_inspection(p_inspection_id, 'approved', p_checklist, p_assessment, p_photos);
  select * into v_stage from public.project_stages where id = v_insp.stage_id for update;
  select * into v_project from public.projects where id = v_insp.project_id;
  select * into v_family from public.families where id = v_project.family_id;

  v_amount := round(v_project.contract_value_cents * v_stage.pct / 100.0);
  v_success := round(v_amount * v_project.success_fee_pct / 100.0);
  v_med_total := round(v_project.contract_value_cents * v_project.mediation_fee_pct / 100.0);
  v_med_award := round(v_med_total / 2.0);

  update public.project_stages set status = 'paid' where id = v_stage.id;

  insert into public.escrow_movements (project_id, stage_id, inspection_id, type, amount_cents)
  select v_project.id, v_stage.id, v_insp.id, m.type, m.amount
  from (values ('release', v_amount - v_success), ('fee_success', v_success),
               ('fee_mediation_award', case when v_stage.ord = 1 then v_med_award else 0 end),
               ('fee_mediation_handover', case when v_stage.ord = 7 then v_med_total - v_med_award else 0 end)
  ) as m(type, amount)
  where m.amount > 0;

  select * into v_next from public.project_stages where project_id = v_project.id and ord = v_stage.ord + 1 for update;
  if v_next.id is not null then
    update public.project_stages set status = 'in_progress' where id = v_next.id and status = 'pending';
    -- A família deposita na caução o valor da etapa seguinte (simulado).
    insert into public.escrow_movements (project_id, stage_id, type, amount_cents)
    values (v_project.id, v_next.id, 'deposit', round(v_project.contract_value_cents * v_next.pct / 100.0));
  end if;

  -- Mensagem automática ("Boas notícias: a etapa … foi aprovada pela fiscal e paga ao construtor.").
  insert into public.family_messages (family_id, author_id, author_role, body, body_key, body_params, read_by_mediator_at)
  values (v_family.id, v_family.mediator_id, 'mediator', 'build.auto.stageApproved', 'build.auto.stageApproved',
          jsonb_build_object('stage', v_stage.name_key), now());

  update public.families
  set next_action_key = case when v_next.id is null then 'build.next.keys' else 'build.next.followStage' end,
      next_action_params = case when v_next.id is null then null else jsonb_build_object('n', v_next.ord) end
  where id = v_family.id;

  return v_amount;
end $$;

create or replace function public.request_corrections(
  p_inspection_id uuid, p_checklist jsonb, p_assessment text, p_photos text[] default '{}'
) returns void language plpgsql security definer set search_path = public as $$
declare v_insp public.inspections;
begin
  v_insp := public.close_inspection(p_inspection_id, 'corrections', p_checklist, p_assessment, p_photos);
  update public.project_stages set status = 'corrections' where id = v_insp.stage_id;
end $$;

-- Relatórios da fiscal (obra da família e histórico da fiscal), com o nome de quem assinou
-- (o RLS de profiles não expõe perfis de terceiros).
create or replace function public.inspection_reports(p_project_id uuid default null)
returns table (
  id uuid, project_id uuid, stage_ord integer, stage_key text, status text, assessment text,
  photos text[], decided_at timestamptz, inspector_name text
) language sql stable security definer set search_path = public as $$
  select i.id, i.project_id, s.ord, s.name_key, i.status, i.assessment, i.photos, i.decided_at, p.name
  from public.inspections i
  join public.project_stages s on s.id = i.stage_id
  left join public.profiles p on p.id = i.inspector_id
  where i.status <> 'requested'
    and (p_project_id is null or i.project_id = p_project_id)
    and (public.can_see_project(i.project_id) or i.inspector_id = auth.uid())
  order by i.decided_at desc;
$$;

-- ---------------------------------------------------------------------------
-- Família: SOS Obra (resposta em 4 h úteis, mediação em 48 h)
-- ---------------------------------------------------------------------------
create or replace function public.open_sos_case(p_body text)
returns text language plpgsql security definer set search_path = public as $$
declare v_family uuid := public.my_family_id(); v_project uuid; v_ref text;
begin
  if v_family is null or not public.has_role('build', array['family']) then raise exception 'build.err.notFamily'; end if;
  if p_body is null or length(trim(p_body)) = 0 or length(p_body) > 4000 then raise exception 'build.err.invalid'; end if;
  select id into v_project from public.projects where family_id = v_family order by created_at limit 1;

  insert into public.support_cases (area, origin, user_id, family_id, project_id, body, contact_due_at, resolution_due_at)
  values ('build', 'sos', auth.uid(), v_family, v_project, trim(p_body),
          public.add_business_hours(now(), 4), now() + interval '48 hours')
  returning ref into v_ref;

  update public.families set alert_key = 'build.alert.sosOpen' where id = v_family;
  insert into public.family_messages (family_id, author_id, author_role, body, body_key, body_params, read_by_family_at)
  values (v_family, auth.uid(), 'family', trim(p_body), 'build.auto.sos', jsonb_build_object('ref', v_ref), now());
  return v_ref;
end $$;

-- ---------------------------------------------------------------------------
-- Mensagens: mediadora responde; cada lado marca como lidas
-- ---------------------------------------------------------------------------
create or replace function public.send_mediator_message(p_family_id uuid, p_body text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.is_family_mediator(p_family_id) then raise exception 'build.err.notFound'; end if;
  if p_body is null or length(trim(p_body)) = 0 or length(p_body) > 4000 then raise exception 'build.err.invalid'; end if;
  insert into public.family_messages (family_id, author_id, author_role, body, read_by_mediator_at)
  values (p_family_id, auth.uid(), 'mediator', trim(p_body), now())
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.mark_family_messages_read()
returns void language plpgsql security definer set search_path = public as $$
declare v_family uuid := public.my_family_id();
begin
  if v_family is null then return; end if;
  update public.family_messages set read_by_family_at = now()
  where family_id = v_family and author_role <> 'family' and read_by_family_at is null;
end $$;

create or replace function public.mark_mediator_messages_read(p_family_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_family_mediator(p_family_id) then raise exception 'build.err.notFound'; end if;
  update public.family_messages set read_by_mediator_at = now()
  where family_id = p_family_id and author_role = 'family' and read_by_mediator_at is null;
end $$;

-- ---------------------------------------------------------------------------
-- Mediadora: carteira (tarefaForm, fase, resolveAlerta)
-- ---------------------------------------------------------------------------
create or replace function public.create_family_task(p_family_id uuid, p_title text, p_owner text, p_due date)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.is_family_mediator(p_family_id) then raise exception 'build.err.notFound'; end if;
  if p_title is null or length(trim(p_title)) = 0 or length(p_title) > 200 then raise exception 'build.err.invalid'; end if;
  if p_owner not in ('family', 'mediator') then raise exception 'build.err.invalid'; end if;
  if p_due is not null and p_due < (now() at time zone 'Europe/Lisbon')::date then raise exception 'build.err.pastDate'; end if;
  insert into public.family_tasks (family_id, title, owner, due_date, created_by)
  values (p_family_id, trim(p_title), p_owner, p_due, auth.uid())
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.advance_family_stage(p_family_id uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare v_stage integer;
begin
  if not public.is_family_mediator(p_family_id) then raise exception 'build.err.notFound'; end if;
  update public.families set stage = stage + 1 where id = p_family_id and stage < 5 returning stage into v_stage;
  if v_stage is null then raise exception 'build.err.lastPhase'; end if;
  return v_stage;
end $$;

create or replace function public.clear_family_alert(p_family_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_family_mediator(p_family_id) then raise exception 'build.err.notFound'; end if;
  update public.families set alert = null, alert_key = null where id = p_family_id;
end $$;

-- ---------------------------------------------------------------------------
-- Execução só por utilizadores autenticados
-- ---------------------------------------------------------------------------
revoke execute on function public.request_inspection(uuid) from public, anon;
revoke execute on function public.approve_stage(uuid, jsonb, text, text[]) from public, anon;
revoke execute on function public.request_corrections(uuid, jsonb, text, text[]) from public, anon;
revoke execute on function public.inspection_reports(uuid) from public, anon;
revoke execute on function public.open_sos_case(text) from public, anon;
revoke execute on function public.send_mediator_message(uuid, text) from public, anon;
revoke execute on function public.mark_family_messages_read() from public, anon;
revoke execute on function public.mark_mediator_messages_read(uuid) from public, anon;
revoke execute on function public.create_family_task(uuid, text, text, date) from public, anon;
revoke execute on function public.advance_family_stage(uuid) from public, anon;
revoke execute on function public.clear_family_alert(uuid) from public, anon;

-- ---------------------------------------------------------------------------
-- Tempo real (o Realtime aplica o RLS)
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table
  public.inspections, public.project_stages, public.support_cases, public.families;

-- ---------------------------------------------------------------------------
-- Storage: fotos das vistorias (privado). Caminho: <project_id>/<inspection_id>/<ficheiro>
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vistorias', 'vistorias', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

create policy "vistorias: a fiscal atribuída envia fotos" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'vistorias'
    and public.can_upload_inspection_photo((storage.foldername(name))[1], (storage.foldername(name))[2])
  );
create policy "vistorias: quem vê a obra vê as fotos" on storage.objects for select to authenticated
  using (bucket_id = 'vistorias' and public.can_see_project_folder((storage.foldername(name))[1]));
