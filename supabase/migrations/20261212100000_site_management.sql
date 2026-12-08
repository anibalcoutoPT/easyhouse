-- Gestão da obra (construtor e equipa de obra) + Plano Pro. Parte 1: dados e regras.
--
-- Princípios (pedido "Gestão da obra"):
--   * Custos, margens e orçamentado vs real: só os gestores do construtor (builder_members com papel builder).
--     As tabelas de custos NÃO usam can_see_project (que deixa o admin ler a obra): usam is_work_manager.
--   * A equipa de obra (papel build/site_worker) nunca vê valores, custos nem dados da família; só lê a obra a que
--     está associada e só escreve presenças, fotos, notas e pedidos dessa obra.
--   * Família, mediadora e fiscal: etapas, prazos, diário partilhado, fotos partilhadas e trabalhos a mais.
--   * Admin de Construir e Direção: indicadores e percentagens (admin_works_health), nunca faturas nem linhas de custo.
--   * Plano Pro verificado na BD (is_builder_pro) e no servidor; o Gratuito fica em leitura acima dos limites, sem
--     perder dados (is_work_writable).
--
-- site_works liga cada obra gerida a uma obra da EasyHouse (projects) OU a uma obra externa (external_projects);
-- despesas, presenças, entradas, diário e plano de custos apontam todos para work_id.
-- Valores em cêntimos. Erros devolvidos como chaves de i18n (site.err.*, plan.err.*).

-- ---------------------------------------------------------------------------
-- Papel novo: Equipa de obra (build/site_worker). Não entra em area_roles(): só o construtor o cria (A minha equipa).
-- ---------------------------------------------------------------------------
alter table public.user_area_roles drop constraint valid_role;
alter table public.user_area_roles add constraint valid_role check (
  (area = 'build' and role in ('family', 'mediator', 'builder', 'inspector', 'admin', 'site_worker')) or
  (area = 'services' and role in ('client', 'professional', 'admin'))
);

-- ---------------------------------------------------------------------------
-- Colunas novas em tabelas existentes
-- ---------------------------------------------------------------------------
-- Código do construtor para a entrada da equipa (ex.: RIB-4821).
alter table public.builders add column team_code text unique check (team_code is null or team_code ~ '^[A-Z]{3}-[0-9]{4}$');

create or replace function public.new_team_code(p_name text)
returns text language plpgsql volatile set search_path = public as $$
declare
  v_prefix text := upper(substr(regexp_replace(
    translate(coalesce(p_name, ''), 'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇáàâãäéèêëíìîïóòôõöúùûüç',
                                    'AAAAAEEEEIIIIOOOOOUUUUCaaaaaeeeeiiiiooooouuuuc'), '[^A-Za-z]', '', 'g'), 1, 3));
  v_code text;
begin
  v_prefix := rpad(v_prefix, 3, 'X');
  loop
    v_code := v_prefix || '-' || lpad((1000 + floor(random() * 9000))::int::text, 4, '0');
    exit when not exists (select 1 from public.builders where team_code = v_code);
  end loop;
  return v_code;
end $$;
revoke execute on function public.new_team_code(text) from public, anon, authenticated;

create or replace function public.builders_team_code()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.team_code is null then new.team_code := public.new_team_code(new.trading_name); end if;
  elsif new.team_code is distinct from old.team_code and auth.uid() is not null and not public.is_area_admin('build') then
    raise exception 'build.err.forbiddenField';
  end if;
  return new;
end $$;
create trigger builders_team_code before insert or update on public.builders
  for each row execute function public.builders_team_code();
update public.builders set team_code = public.new_team_code(trading_name) where team_code is null;

-- Prazo da Casa Garantida e orçamento adjudicado (plano de custos).
alter table public.projects
  add column quote_id uuid references public.quotes (id),
  add column starts_on date,
  add column due_on date;
alter table public.project_stages add column planned_end_on date;

-- Plano: limites do Gratuito e dias de teste (o preço proMonthlyCents já existe; editável pela Direção).
update public.settings
set value = value || '{"proTrialDays":30,"freeMaxWorks":2,"freeMaxCrew":3}'::jsonb
where key = 'plans';

-- ---------------------------------------------------------------------------
-- Obras externas (só Pro) e ligação comum (site_works)
-- ---------------------------------------------------------------------------
create table public.external_projects (
  id uuid primary key default gen_random_uuid(),
  builder_id uuid not null references public.builders (id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 120),
  client_name text check (client_name is null or length(client_name) <= 120),
  address text check (address is null or length(address) <= 200),
  municipality text check (municipality is null or length(municipality) <= 80),
  contract_value_cents bigint not null check (contract_value_cents > 0),
  starts_on date,
  due_on date,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (due_on is null or starts_on is null or due_on >= starts_on)
);
create index external_projects_builder on public.external_projects (builder_id);
create trigger external_projects_updated_at before update on public.external_projects
  for each row execute function public.set_updated_at();

-- Etapas próprias da obra externa (nome livre; % do valor recebido quando a etapa fica feita).
create table public.external_project_stages (
  id uuid primary key default gen_random_uuid(),
  external_project_id uuid not null references public.external_projects (id) on delete cascade,
  ord integer not null check (ord between 1 and 20),
  name text not null check (length(btrim(name)) between 1 and 80),
  pct integer not null check (pct between 0 and 100),
  planned_end_on date,
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'done')),
  updated_at timestamptz not null default now(),
  unique (external_project_id, ord)
);
create trigger external_project_stages_updated_at before update on public.external_project_stages
  for each row execute function public.set_updated_at();

create table public.site_works (
  id uuid primary key default gen_random_uuid(),
  builder_id uuid not null references public.builders (id) on delete cascade,
  project_id uuid unique references public.projects (id) on delete cascade,
  external_project_id uuid unique references public.external_projects (id) on delete cascade,
  active boolean not null default true,
  today_task text check (today_task is null or length(today_task) <= 200),
  today_task_on date,
  -- Capítulo onde entra o custo da mão de obra das presenças (o construtor muda em "Mão de obra").
  labour_chapter_key text not null default 'structure' references public.quote_chapters (key),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(project_id, external_project_id) = 1)
);
create index site_works_builder on public.site_works (builder_id, active);
create trigger site_works_updated_at before update on public.site_works
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Plano de custos, despesas
-- ---------------------------------------------------------------------------
create table public.cost_plan_lines (
  work_id uuid not null references public.site_works (id) on delete cascade,
  chapter_key text not null references public.quote_chapters (key),
  budget_cents bigint not null default 0 check (budget_cents >= 0),
  updated_at timestamptz not null default now(),
  primary key (work_id, chapter_key)
);
create trigger cost_plan_lines_updated_at before update on public.cost_plan_lines
  for each row execute function public.set_updated_at();

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.site_works (id) on delete cascade,
  chapter_key text not null references public.quote_chapters (key),
  kind text not null default 'material' check (kind in ('material', 'labour', 'subcontract', 'equipment', 'other')),
  supplier text check (supplier is null or length(supplier) <= 120),
  supplier_nif text check (supplier_nif is null or supplier_nif ~ '^[0-9]{9}$'),
  spent_on date not null default current_date,
  net_cents bigint check (net_cents is null or net_cents >= 0),
  vat_cents bigint check (vat_cents is null or vat_cents >= 0),
  total_cents bigint not null check (total_cents > 0),
  receipt_path text,
  status text not null default 'draft' check (status in ('draft', 'confirmed')),
  source text not null default 'manual' check (source in ('manual', 'photo')),
  client_ref uuid unique,
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (net_cents is null or vat_cents is null or net_cents + vat_cents = total_cents)
);
create index expenses_work on public.expenses (work_id, spent_on desc);
create trigger expenses_updated_at before update on public.expenses
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Equipa de obra
-- ---------------------------------------------------------------------------
create table public.crew_members (
  id uuid primary key default gen_random_uuid(),
  builder_id uuid not null references public.builders (id) on delete cascade,
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 80),
  lead boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index crew_members_builder on public.crew_members (builder_id, active);
create trigger crew_members_updated_at before update on public.crew_members
  for each row execute function public.set_updated_at();

-- Custo/hora: tabela à parte para que a própria pessoa nunca o leia (só os gestores do construtor).
create table public.crew_rates (
  crew_member_id uuid primary key references public.crew_members (id) on delete cascade,
  hourly_cost_cents integer not null default 0 check (hourly_cost_cents between 0 and 100000),
  updated_at timestamptz not null default now()
);
create trigger crew_rates_updated_at before update on public.crew_rates
  for each row execute function public.set_updated_at();

-- PIN da entrada na app (bcrypt). Só o servidor (service role) lê e escreve; sem políticas RLS.
create table public.crew_credentials (
  crew_member_id uuid primary key references public.crew_members (id) on delete cascade,
  builder_id uuid not null references public.builders (id) on delete cascade,
  pin_hash text not null,
  updated_at timestamptz not null default now()
);

-- Tentativas de entrada (limite contra adivinhar o PIN). Só o servidor.
create table public.crew_login_attempts (
  id bigint generated always as identity primary key,
  key text not null,
  success boolean not null,
  created_at timestamptz not null default now()
);
create index crew_login_attempts_key on public.crew_login_attempts (key, created_at desc);

create table public.crew_assignments (
  crew_member_id uuid not null references public.crew_members (id) on delete cascade,
  work_id uuid not null references public.site_works (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (crew_member_id, work_id)
);
create index crew_assignments_work on public.crew_assignments (work_id);

create table public.time_entries (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.site_works (id) on delete cascade,
  crew_member_id uuid not null references public.crew_members (id) on delete cascade,
  day date not null,
  started_at timestamptz not null,
  ended_at timestamptz,
  chapter_key text not null references public.quote_chapters (key),
  client_ref uuid unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ended_at is null or ended_at >= started_at)
);
create index time_entries_work_day on public.time_entries (work_id, day);
create index time_entries_member on public.time_entries (crew_member_id, day);
create trigger time_entries_updated_at before update on public.time_entries
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Em obra: entradas (foto, falta de material, problema), diário, trabalhos a mais
-- ---------------------------------------------------------------------------
create table public.site_entries (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.site_works (id) on delete cascade,
  kind text not null check (kind in ('photo', 'missing_material', 'problem')),
  photo_path text,
  body text check (body is null or length(body) <= 500),
  author_id uuid not null references public.profiles (id) default auth.uid(),
  happened_at timestamptz not null default now(),
  status text not null default 'new' check (status in ('new', 'seen', 'resolved')),
  client_ref uuid unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (photo_path is not null or nullif(btrim(body), '') is not null)
);
create index site_entries_work on public.site_entries (work_id, happened_at desc);
create trigger site_entries_updated_at before update on public.site_entries
  for each row execute function public.set_updated_at();

create table public.site_diary (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.site_works (id) on delete cascade,
  day date not null,
  work_done text check (work_done is null or length(work_done) <= 2000),
  who_present text check (who_present is null or length(who_present) <= 500),
  problems text check (problems is null or length(problems) <= 1000),
  shared_with_family boolean not null default false,
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (work_id, day)
);
create trigger site_diary_updated_at before update on public.site_diary
  for each row execute function public.set_updated_at();

create table public.site_diary_photos (
  id uuid primary key default gen_random_uuid(),
  diary_id uuid not null references public.site_diary (id) on delete cascade,
  photo_path text not null,
  shared boolean not null default false,
  unique (diary_id, photo_path)
);

create table public.change_orders (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.site_works (id) on delete cascade,
  description text not null check (length(btrim(description)) between 1 and 500),
  photo_path text,
  amount_cents bigint not null check (amount_cents > 0),
  extra_days integer not null default 0 check (extra_days between 0 and 365),
  chapter_key text not null default 'finishes' references public.quote_chapters (key),
  status text not null default 'draft' check (status in ('draft', 'sent', 'approved', 'refused')),
  sent_at timestamptz,
  decided_by uuid references public.profiles (id),
  decided_at timestamptz,
  refusal_reason text check (refusal_reason is null or length(refusal_reason) <= 500),
  reminded_at timestamptz,
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index change_orders_work on public.change_orders (work_id, status);
create trigger change_orders_updated_at before update on public.change_orders
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Plano Pro
-- ---------------------------------------------------------------------------
create table public.builder_subscriptions (
  id uuid primary key default gen_random_uuid(),
  builder_id uuid not null unique references public.builders (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  status text not null default 'active' check (status in ('trial', 'active', 'past_due', 'canceled')),
  trial_used boolean not null default false,
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  ends_at timestamptz,
  stripe_customer_id text,
  stripe_subscription_id text unique,
  simulated boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger builder_subscriptions_updated_at before update on public.builder_subscriptions
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Avisos dentro da app (contador em tempo real) e origem das notificações push
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind ~ '^notif\.[A-Za-z]+$'),
  params jsonb not null default '{}'::jsonb,
  url text,
  read_at timestamptz,
  push_sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user on public.notifications (user_id, read_at, created_at desc);

-- ---------------------------------------------------------------------------
-- Funções de acesso
-- ---------------------------------------------------------------------------
create or replace function public.is_builder_manager(p_builder_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_builder_member(p_builder_id) and public.has_role('build', array['builder']);
$$;

create or replace function public.is_builder_pro(p_builder_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.builder_subscriptions s
    where s.builder_id = p_builder_id and s.plan = 'pro'
      and (s.status in ('active', 'past_due')
           or (s.status = 'trial' and s.trial_ends_at > now())
           or (s.status = 'canceled' and s.ends_at > now()))
  );
$$;

create or replace function public.plan_settings()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select value from public.settings where key = 'plans'), '{}'::jsonb);
$$;

create or replace function public.is_work_manager(p_work_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.site_works w where w.id = p_work_id and public.is_builder_manager(w.builder_id));
$$;

create or replace function public.my_crew_member_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.crew_members where user_id = auth.uid() and active
     and public.has_role('build', array['site_worker']);
$$;

create or replace function public.is_work_crew(p_work_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.crew_assignments a
    join public.crew_members m on m.id = a.crew_member_id
    join public.site_works w on w.id = a.work_id and w.builder_id = m.builder_id
    where a.work_id = p_work_id and m.user_id = auth.uid() and m.active
  ) and public.has_role('build', array['site_worker']);
$$;

-- Gratuito: só as N obras EasyHouse ativas mais antigas se podem alterar; as externas exigem Pro.
create or replace function public.is_work_writable(p_work_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select w.active and (
      public.is_builder_pro(w.builder_id)
      or (w.project_id is not null and w.id in (
            select w2.id from public.site_works w2
            where w2.builder_id = w.builder_id and w2.active and w2.project_id is not null
            order by w2.created_at, w2.id
            limit coalesce((public.plan_settings() ->> 'freeMaxWorks')::int, 2)))
    )
    from public.site_works w where w.id = p_work_id
  ), false);
$$;

-- Família (membro), a sua mediadora ou a fiscal atribuída. NÃO inclui a administração.
create or replace function public.is_project_party(p_project_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.projects p where p.id = p_project_id
      and (public.is_family_member(p.family_id) or public.is_family_mediator(p.family_id)
           or public.is_project_inspector(p.id))
  );
$$;

create or replace function public.is_work_party(p_work_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.site_works w where w.id = p_work_id and w.project_id is not null
                 and public.is_project_party(w.project_id));
$$;

-- Storage: pasta "<work_id>/..." comparada como texto.
create or replace function public.can_write_work_folder(p_folder text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.site_works w where w.id::text = p_folder
                 and (public.is_work_manager(w.id) or public.is_work_crew(w.id)) and public.is_work_writable(w.id));
$$;

create or replace function public.is_work_manager_folder(p_folder text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.site_works w where w.id::text = p_folder and public.is_work_manager(w.id));
$$;

-- Foto partilhada com a família/mediadora/fiscal: no diário partilhado ou num trabalho a mais enviado.
create or replace function public.is_shared_work_photo(p_path text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.site_diary_photos dp join public.site_diary d on d.id = dp.diary_id
    where dp.photo_path = p_path and dp.shared and d.shared_with_family and public.is_work_party(d.work_id)
  ) or exists (
    select 1 from public.change_orders c
    where c.photo_path = p_path and c.status <> 'draft' and public.is_work_party(c.work_id)
  );
$$;

-- ---------------------------------------------------------------------------
-- Notificações (avisos): uma linha por pessoa; o contador e a push leem daqui.
-- ---------------------------------------------------------------------------
create or replace function public.notify(p_user_id uuid, p_kind text, p_params jsonb, p_url text)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, kind, params, url) values (p_user_id, p_kind, coalesce(p_params, '{}'), p_url);
$$;
revoke execute on function public.notify(uuid, text, jsonb, text) from public, anon, authenticated;

create or replace function public.notify_builder_managers(p_builder_id uuid, p_kind text, p_params jsonb, p_url text)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, kind, params, url)
  select m.user_id, p_kind, coalesce(p_params, '{}'), p_url
  from public.builder_members m
  join public.user_area_roles r on r.user_id = m.user_id and r.area = 'build' and r.role = 'builder'
  where m.builder_id = p_builder_id;
$$;
revoke execute on function public.notify_builder_managers(uuid, text, jsonb, text) from public, anon, authenticated;

create or replace function public.mark_notifications_read(p_ids uuid[] default null)
returns void language sql security definer set search_path = public as $$
  update public.notifications set read_at = now()
  where user_id = auth.uid() and read_at is null and (p_ids is null or id = any (p_ids));
$$;
revoke execute on function public.mark_notifications_read(uuid[]) from public, anon;

-- ---------------------------------------------------------------------------
-- Criação automática: obra gerida para cada obra da Casa Garantida, plano de custos a partir do orçamento
-- ---------------------------------------------------------------------------
create or replace function public.seed_cost_plan(p_work_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_work public.site_works; v_quote uuid; v_value bigint;
begin
  select * into v_work from public.site_works where id = p_work_id;
  if v_work.project_id is not null then
    select quote_id, contract_value_cents into v_quote, v_value from public.projects where id = v_work.project_id;
  else
    select contract_value_cents into v_value from public.external_projects where id = v_work.external_project_id;
  end if;

  if v_quote is not null and exists (select 1 from public.quote_lines where quote_id = v_quote) then
    insert into public.cost_plan_lines (work_id, chapter_key, budget_cents)
    select p_work_id, c.key, coalesce(case when l.state = 'included' then l.amount_cents end, 0)
    from public.quote_chapters c
    left join public.quote_lines l on l.quote_id = v_quote and l.chapter_key = c.key
    on conflict (work_id, chapter_key) do nothing;
  else
    insert into public.cost_plan_lines (work_id, chapter_key, budget_cents)
    select p_work_id, c.key, round(v_value * c.share)::bigint from public.quote_chapters c
    on conflict (work_id, chapter_key) do nothing;
  end if;
end $$;
revoke execute on function public.seed_cost_plan(uuid) from public, anon, authenticated;

create or replace function public.site_works_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.seed_cost_plan(new.id);
  return new;
end $$;
create trigger site_works_after_insert after insert on public.site_works
  for each row execute function public.site_works_after_insert();

create or replace function public.projects_create_site_work()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.site_works (builder_id, project_id) values (new.builder_id, new.id) on conflict do nothing;
  return new;
end $$;
create trigger projects_create_site_work after insert on public.projects
  for each row execute function public.projects_create_site_work();

insert into public.site_works (builder_id, project_id, created_at)
select p.builder_id, p.id, p.created_at from public.projects p on conflict do nothing;

create or replace function public.external_projects_create_site_work()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.site_works (builder_id, external_project_id) values (new.builder_id, new.id);
  return new;
end $$;
create trigger external_projects_create_site_work after insert on public.external_projects
  for each row execute function public.external_projects_create_site_work();

-- ---------------------------------------------------------------------------
-- Guardas
-- ---------------------------------------------------------------------------
-- O construtor só muda a tarefa do dia, o capítulo da mão de obra e se a obra está ativa.
create or replace function public.site_works_guard()
returns trigger language plpgsql as $$
begin
  if auth.uid() is null then return new; end if;
  if new.builder_id is distinct from old.builder_id or new.project_id is distinct from old.project_id
     or new.external_project_id is distinct from old.external_project_id then
    raise exception 'build.err.forbiddenField';
  end if;
  if new.today_task is distinct from old.today_task then new.today_task_on := current_date; end if;
  return new;
end $$;
create trigger site_works_guard before update on public.site_works
  for each row execute function public.site_works_guard();

-- Gratuito: no máximo freeMaxCrew pessoas ativas na equipa (o servidor também verifica antes de criar a conta).
create or replace function public.crew_members_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_max int := coalesce((public.plan_settings() ->> 'freeMaxCrew')::int, 3);
begin
  if tg_op = 'UPDATE' and (new.builder_id is distinct from old.builder_id or new.user_id is distinct from old.user_id) then
    raise exception 'build.err.forbiddenField';
  end if;
  if new.active and (tg_op = 'INSERT' or not old.active) and not public.is_builder_pro(new.builder_id)
     and (select count(*) from public.crew_members where builder_id = new.builder_id and active and id <> new.id) >= v_max then
    raise exception 'plan.err.limitCrew';
  end if;
  return new;
end $$;
create trigger crew_members_guard before insert or update on public.crew_members
  for each row execute function public.crew_members_guard();

-- A pessoa só pode ser associada a obras do seu construtor.
create or replace function public.crew_assignments_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.crew_members m join public.site_works w on w.builder_id = m.builder_id
                 where m.id = new.crew_member_id and w.id = new.work_id) then
    raise exception 'site.err.notFound';
  end if;
  return new;
end $$;
create trigger crew_assignments_guard before insert on public.crew_assignments
  for each row execute function public.crew_assignments_guard();

-- Despesas: o capítulo, o trabalho e quem criou não mudam de obra; confirmar fecha a despesa.
create or replace function public.expenses_guard()
returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.work_id is distinct from old.work_id then raise exception 'build.err.forbiddenField'; end if;
  if tg_op = 'UPDATE' and old.status = 'confirmed' and new.status = 'draft' then raise exception 'build.err.transition'; end if;
  return new;
end $$;
create trigger expenses_guard before insert or update on public.expenses
  for each row execute function public.expenses_guard();

-- Entradas da obra: quem é da equipa só cria (estado "novo"); só o construtor muda o estado.
create or replace function public.site_entries_guard()
returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and (new.work_id is distinct from old.work_id or new.author_id is distinct from old.author_id
     or new.kind is distinct from old.kind or new.photo_path is distinct from old.photo_path
     or new.body is distinct from old.body) then
    raise exception 'build.err.forbiddenField';
  end if;
  if tg_op = 'INSERT' and new.happened_at > now() + interval '10 minutes' then new.happened_at := now(); end if;
  return new;
end $$;
create trigger site_entries_guard before insert or update on public.site_entries
  for each row execute function public.site_entries_guard();

-- Trabalhos a mais: o construtor só edita em rascunho; estado muda só pelas funções.
create or replace function public.change_orders_guard()
returns trigger language plpgsql as $$
begin
  if current_setting('app.internal', true) = 'on' then return new; end if;
  if tg_op = 'INSERT' and new.status <> 'draft' then raise exception 'build.err.transition'; end if;
  if tg_op = 'UPDATE' and (old.status <> 'draft' or new.status is distinct from old.status
     or new.work_id is distinct from old.work_id) then
    raise exception 'build.err.transition';
  end if;
  return new;
end $$;
create trigger change_orders_guard before insert or update on public.change_orders
  for each row execute function public.change_orders_guard();

-- Trabalhos a mais só nas obras da Casa Garantida (a família aprova na plataforma).
create or replace function public.change_orders_easyhouse_only()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.site_works where id = new.work_id and project_id is not null) then
    raise exception 'site.err.changeOrderExternal';
  end if;
  return new;
end $$;
create trigger change_orders_easyhouse_only before insert on public.change_orders
  for each row execute function public.change_orders_easyhouse_only();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.external_projects enable row level security;
alter table public.external_project_stages enable row level security;
alter table public.site_works enable row level security;
alter table public.cost_plan_lines enable row level security;
alter table public.expenses enable row level security;
alter table public.crew_members enable row level security;
alter table public.crew_rates enable row level security;
alter table public.crew_credentials enable row level security;
alter table public.crew_login_attempts enable row level security;
alter table public.crew_assignments enable row level security;
alter table public.time_entries enable row level security;
alter table public.site_entries enable row level security;
alter table public.site_diary enable row level security;
alter table public.site_diary_photos enable row level security;
alter table public.change_orders enable row level security;
alter table public.builder_subscriptions enable row level security;
alter table public.notifications enable row level security;

revoke all on public.crew_credentials, public.crew_login_attempts from anon, authenticated;

-- Obras externas: só o construtor; criar e alterar só em Pro (ver sem Pro: leitura, nada se perde).
create policy "construtor lê as suas obras externas" on public.external_projects for select to authenticated
  using (public.is_builder_manager(builder_id));
create policy "construtor Pro cria obras externas" on public.external_projects for insert to authenticated
  with check (public.is_builder_manager(builder_id) and public.is_builder_pro(builder_id) and created_by = auth.uid());
create policy "construtor Pro altera obras externas" on public.external_projects for update to authenticated
  using (public.is_builder_manager(builder_id) and public.is_builder_pro(builder_id))
  with check (public.is_builder_manager(builder_id) and public.is_builder_pro(builder_id));

create policy "construtor lê etapas externas" on public.external_project_stages for select to authenticated
  using (exists (select 1 from public.external_projects e where e.id = external_project_id and public.is_builder_manager(e.builder_id)));
create policy "construtor Pro gere etapas externas" on public.external_project_stages for all to authenticated
  using (exists (select 1 from public.external_projects e where e.id = external_project_id
                 and public.is_builder_manager(e.builder_id) and public.is_builder_pro(e.builder_id)))
  with check (exists (select 1 from public.external_projects e where e.id = external_project_id
                 and public.is_builder_manager(e.builder_id) and public.is_builder_pro(e.builder_id)));

-- Obras geridas: o construtor e a equipa associada leem; só o construtor altera.
create policy "ler obras geridas" on public.site_works for select to authenticated
  using (public.is_builder_manager(builder_id) or public.is_work_crew(id));
create policy "construtor altera a obra gerida" on public.site_works for update to authenticated
  using (public.is_builder_manager(builder_id)) with check (public.is_builder_manager(builder_id));

-- Custos: só o construtor.
create policy "construtor lê o plano de custos" on public.cost_plan_lines for select to authenticated
  using (public.is_work_manager(work_id));
create policy "construtor ajusta o plano de custos" on public.cost_plan_lines for update to authenticated
  using (public.is_work_manager(work_id) and public.is_work_writable(work_id))
  with check (public.is_work_manager(work_id) and public.is_work_writable(work_id));

create policy "construtor lê despesas" on public.expenses for select to authenticated
  using (public.is_work_manager(work_id));
create policy "construtor regista despesas" on public.expenses for insert to authenticated
  with check (public.is_work_manager(work_id) and public.is_work_writable(work_id) and created_by = auth.uid());
create policy "construtor corrige despesas" on public.expenses for update to authenticated
  using (public.is_work_manager(work_id) and public.is_work_writable(work_id))
  with check (public.is_work_manager(work_id) and public.is_work_writable(work_id));
create policy "construtor apaga despesas" on public.expenses for delete to authenticated
  using (public.is_work_manager(work_id) and public.is_work_writable(work_id));

-- Equipa: o construtor vê e gere a sua; cada pessoa vê a sua ficha (sem custo/hora: está em crew_rates).
create policy "ler equipa" on public.crew_members for select to authenticated
  using (public.is_builder_manager(builder_id) or user_id = auth.uid());
create policy "construtor altera a equipa" on public.crew_members for update to authenticated
  using (public.is_builder_manager(builder_id)) with check (public.is_builder_manager(builder_id));

create policy "construtor gere custo/hora" on public.crew_rates for all to authenticated
  using (exists (select 1 from public.crew_members m where m.id = crew_member_id and public.is_builder_manager(m.builder_id)))
  with check (exists (select 1 from public.crew_members m where m.id = crew_member_id and public.is_builder_manager(m.builder_id)));

create policy "ler associações à obra" on public.crew_assignments for select to authenticated
  using (public.is_work_manager(work_id)
         or exists (select 1 from public.crew_members m where m.id = crew_member_id and m.user_id = auth.uid()));
create policy "construtor associa a obras" on public.crew_assignments for insert to authenticated
  with check (public.is_work_manager(work_id));
create policy "construtor retira de obras" on public.crew_assignments for delete to authenticated
  using (public.is_work_manager(work_id));

-- Presenças: o construtor gere; a pessoa lê as suas (escreve só por crew_clock).
create policy "ler presenças" on public.time_entries for select to authenticated
  using (public.is_work_manager(work_id)
         or exists (select 1 from public.crew_members m where m.id = crew_member_id and m.user_id = auth.uid()));
create policy "construtor regista presenças" on public.time_entries for insert to authenticated
  with check (public.is_work_manager(work_id) and public.is_work_writable(work_id));
create policy "construtor corrige presenças" on public.time_entries for update to authenticated
  using (public.is_work_manager(work_id) and public.is_work_writable(work_id))
  with check (public.is_work_manager(work_id) and public.is_work_writable(work_id));
create policy "construtor apaga presenças" on public.time_entries for delete to authenticated
  using (public.is_work_manager(work_id) and public.is_work_writable(work_id));

-- Entradas: o construtor lê todas; a equipa cria na sua obra e lê as que enviou.
create policy "ler entradas da obra" on public.site_entries for select to authenticated
  using (public.is_work_manager(work_id) or author_id = auth.uid());
create policy "equipa e construtor registam" on public.site_entries for insert to authenticated
  with check (author_id = auth.uid() and status = 'new' and public.is_work_writable(work_id)
              and (public.is_work_crew(work_id) or public.is_work_manager(work_id)));
create policy "construtor marca visto/resolvido" on public.site_entries for update to authenticated
  using (public.is_work_manager(work_id)) with check (public.is_work_manager(work_id));

-- Diário: o construtor escreve; família, mediadora e fiscal leem só o partilhado.
create policy "ler diário" on public.site_diary for select to authenticated
  using (public.is_work_manager(work_id) or (shared_with_family and public.is_work_party(work_id)));
create policy "construtor escreve o diário" on public.site_diary for insert to authenticated
  with check (public.is_work_manager(work_id) and public.is_work_writable(work_id));
create policy "construtor edita o diário" on public.site_diary for update to authenticated
  using (public.is_work_manager(work_id) and public.is_work_writable(work_id))
  with check (public.is_work_manager(work_id) and public.is_work_writable(work_id));
create policy "construtor apaga o diário" on public.site_diary for delete to authenticated
  using (public.is_work_manager(work_id) and public.is_work_writable(work_id));

create policy "ler fotos do diário" on public.site_diary_photos for select to authenticated
  using (exists (select 1 from public.site_diary d where d.id = diary_id
                 and (public.is_work_manager(d.work_id) or (shared and d.shared_with_family and public.is_work_party(d.work_id)))));
create policy "construtor gere fotos do diário" on public.site_diary_photos for all to authenticated
  using (exists (select 1 from public.site_diary d where d.id = diary_id and public.is_work_manager(d.work_id)))
  with check (exists (select 1 from public.site_diary d where d.id = diary_id and public.is_work_manager(d.work_id)
                      and public.is_work_writable(d.work_id)));

-- Trabalhos a mais: o construtor cria e edita em rascunho; família, mediadora e fiscal veem os enviados.
create policy "ler trabalhos a mais" on public.change_orders for select to authenticated
  using (public.is_work_manager(work_id) or (status <> 'draft' and public.is_work_party(work_id)));
create policy "construtor cria trabalho a mais" on public.change_orders for insert to authenticated
  with check (public.is_work_manager(work_id) and public.is_work_writable(work_id) and created_by = auth.uid());
create policy "construtor edita rascunho" on public.change_orders for update to authenticated
  using (public.is_work_manager(work_id) and status = 'draft')
  with check (public.is_work_manager(work_id) and status = 'draft');
create policy "construtor apaga rascunho" on public.change_orders for delete to authenticated
  using (public.is_work_manager(work_id) and status = 'draft');

-- Subscrição: o construtor lê a sua; a Direção lê todas. Escrita só no servidor (service role) e por funções.
create policy "ler subscrição" on public.builder_subscriptions for select to authenticated
  using (public.is_builder_manager(builder_id) or public.is_superadmin());

-- Avisos: cada um só os seus.
create policy "ler os próprios avisos" on public.notifications for select to authenticated using (user_id = auth.uid());

revoke insert, update, delete on public.notifications, public.builder_subscriptions from authenticated;
revoke insert, delete on public.site_works from authenticated;
revoke insert, delete on public.cost_plan_lines from authenticated;
revoke insert, delete on public.crew_members from authenticated;

-- ---------------------------------------------------------------------------
-- Números da obra (só o construtor)
-- ---------------------------------------------------------------------------
-- Real por capítulo: despesas confirmadas (sem IVA quando conhecido) + horas × custo/hora.
create or replace function public.work_actual_by_chapter(p_work_id uuid)
returns table (chapter_key text, actual_cents bigint)
language sql stable security definer set search_path = public as $$
  select c.key,
    coalesce((select sum(coalesce(e.net_cents, e.total_cents)) from public.expenses e
              where e.work_id = p_work_id and e.chapter_key = c.key and e.status = 'confirmed'), 0)::bigint
    + coalesce((select round(sum(extract(epoch from (t.ended_at - t.started_at)) / 3600.0 * coalesce(r.hourly_cost_cents, 0)))
              from public.time_entries t left join public.crew_rates r on r.crew_member_id = t.crew_member_id
              where t.work_id = p_work_id and t.chapter_key = c.key and t.ended_at is not null), 0)::bigint
  from public.quote_chapters c;
$$;
revoke execute on function public.work_actual_by_chapter(uuid) from public, anon, authenticated;

create or replace function public.work_deviation_pct(p_work_id uuid)
returns numeric language sql stable security definer set search_path = public as $$
  with t as (
    select coalesce(a.actual_cents, 0) as actual, coalesce(l.budget_cents, 0) as budget
    from public.work_actual_by_chapter(p_work_id) a
    left join public.cost_plan_lines l on l.work_id = p_work_id and l.chapter_key = a.chapter_key
  )
  select case when coalesce(sum(budget) filter (where actual > 0), 0) > 0
              then round(100.0 * (sum(actual) - sum(budget) filter (where actual > 0)) / sum(budget) filter (where actual > 0), 1)
              when sum(actual) > 0 then 100 else 0 end
  from t;
$$;
revoke execute on function public.work_deviation_pct(uuid) from public, anon, authenticated;

create or replace function public.work_delay_days(p_work_id uuid)
returns integer language sql stable security definer set search_path = public as $$
  select greatest(0, coalesce((
    select max(current_date - s.planned_end_on) from public.site_works w
    join public.project_stages s on s.project_id = w.project_id
    where w.id = p_work_id and s.status <> 'paid' and s.planned_end_on < current_date
  ), (
    select max(current_date - s.planned_end_on) from public.site_works w
    join public.external_project_stages s on s.external_project_id = w.external_project_id
    where w.id = p_work_id and s.status <> 'done' and s.planned_end_on < current_date
  ), 0));
$$;
revoke execute on function public.work_delay_days(uuid) from public, anon, authenticated;

-- Semáforo: verde no prazo e desvio < 5 %; amarelo atraso até 7 dias ou desvio 5–15 %; vermelho pior.
create or replace function public.work_light(p_delay_days integer, p_deviation_pct numeric)
returns text language sql immutable as $$
  select case
    when coalesce(p_delay_days, 0) <= 0 and coalesce(p_deviation_pct, 0) < 5 then 'green'
    when coalesce(p_delay_days, 0) <= 7 and coalesce(p_deviation_pct, 0) <= 15 then 'yellow'
    else 'red' end;
$$;

create or replace function public.work_progress_pct(p_work_id uuid)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce((
    select sum(s.pct) filter (where s.status = 'paid') from public.site_works w
    join public.project_stages s on s.project_id = w.project_id where w.id = p_work_id
  ), (
    select sum(s.pct) filter (where s.status = 'done') from public.site_works w
    join public.external_project_stages s on s.external_project_id = w.external_project_id where w.id = p_work_id
  ), 0)::int;
$$;
revoke execute on function public.work_progress_pct(uuid) from public, anon, authenticated;

-- Recebido (líquido da taxa de sucesso), Gasto, Falta receber.
create or replace function public.work_money_internal(p_work_id uuid)
returns table (contract_cents bigint, received_cents bigint, spent_cents bigint, to_receive_cents bigint)
language sql stable security definer set search_path = public as $$
  with w as (select * from public.site_works where id = p_work_id),
  c as (
    select
      coalesce(p.contract_value_cents, e.contract_value_cents)::bigint as contract,
      coalesce(round(p.contract_value_cents * (100 - p.success_fee_pct) / 100.0), e.contract_value_cents)::bigint as net_contract,
      case when p.id is not null then
        coalesce((select sum(m.amount_cents) from public.escrow_movements m where m.project_id = p.id and m.type = 'release'), 0)
      else
        coalesce((select round(sum(e.contract_value_cents * s.pct / 100.0)) from public.external_project_stages s
                  where s.external_project_id = e.id and s.status = 'done'), 0)
      end::bigint as received
    from w
    left join public.projects p on p.id = w.project_id
    left join public.external_projects e on e.id = w.external_project_id
  )
  select c.contract, c.received,
         (select coalesce(sum(actual_cents), 0) from public.work_actual_by_chapter(p_work_id))::bigint,
         greatest(0, c.net_contract - c.received)::bigint
  from c;
$$;
revoke execute on function public.work_money_internal(uuid) from public, anon, authenticated;

create or replace function public.work_money(p_work_id uuid)
returns table (contract_cents bigint, received_cents bigint, spent_cents bigint, to_receive_cents bigint)
language sql stable security definer set search_path = public as $$
  select * from public.work_money_internal(p_work_id) where public.is_work_manager(p_work_id);
$$;

create or replace function public.work_budget_vs_actual(p_work_id uuid)
returns table (chapter_key text, budget_cents bigint, actual_cents bigint, deviation_pct numeric)
language sql stable security definer set search_path = public as $$
  select a.chapter_key, coalesce(l.budget_cents, 0)::bigint, a.actual_cents,
         case when coalesce(l.budget_cents, 0) > 0 then round(100.0 * (a.actual_cents - l.budget_cents) / l.budget_cents, 1) end
  from public.work_actual_by_chapter(p_work_id) a
  join public.quote_chapters q on q.key = a.chapter_key
  left join public.cost_plan_lines l on l.work_id = p_work_id and l.chapter_key = a.chapter_key
  where public.is_work_manager(p_work_id)
  order by q.sort;
$$;

-- Lista das obras do construtor (web: Gestão da obra; app: Obra).
create or replace function public.my_works()
returns table (
  work_id uuid, kind text, project_id uuid, external_project_id uuid, title text, municipality text,
  active boolean, writable boolean, contract_cents bigint, received_cents bigint, spent_cents bigint,
  to_receive_cents bigint, progress_pct integer, delay_days integer, deviation_pct numeric, light text,
  worst_chapter_key text, worst_chapter_pct numeric, open_entries integer, pending_change_orders integer,
  today_task text
) language sql stable security definer set search_path = public as $$
  select w.id,
         case when w.project_id is not null then 'easyhouse' else 'external' end,
         w.project_id, w.external_project_id,
         coalesce(p.title, e.name), coalesce(p.municipality, e.municipality),
         w.active, public.is_work_writable(w.id),
         m.contract_cents, m.received_cents, m.spent_cents, m.to_receive_cents,
         public.work_progress_pct(w.id), public.work_delay_days(w.id), public.work_deviation_pct(w.id),
         public.work_light(public.work_delay_days(w.id), public.work_deviation_pct(w.id)),
         worst.chapter_key, worst.pct,
         (select count(*) from public.site_entries s where s.work_id = w.id and s.kind <> 'photo' and s.status <> 'resolved')::int,
         (select count(*) from public.change_orders c where c.work_id = w.id and c.status = 'sent')::int,
         case when w.today_task_on = current_date then w.today_task end
  from public.site_works w
  left join public.projects p on p.id = w.project_id
  left join public.external_projects e on e.id = w.external_project_id
  cross join lateral public.work_money_internal(w.id) m
  left join lateral (
    select a.chapter_key, round(100.0 * (a.actual_cents - l.budget_cents) / l.budget_cents, 1) as pct
    from public.work_actual_by_chapter(w.id) a
    join public.cost_plan_lines l on l.work_id = w.id and l.chapter_key = a.chapter_key and l.budget_cents > 0
    where a.actual_cents > l.budget_cents
    order by (a.actual_cents - l.budget_cents)::numeric / l.budget_cents desc limit 1
  ) worst on true
  where public.is_builder_manager(w.builder_id)
  order by w.active desc, w.created_at;
$$;

-- Backoffice "Obras": só obras EasyHouse; indicadores e percentagens, nunca custos nem faturas.
create or replace function public.admin_works_health()
returns table (
  work_id uuid, project_id uuid, builder_id uuid, builder_name text, family_name text, title text,
  stage_ord integer, stage_name_key text, progress_pct integer, delay_days integer, deviation_pct numeric,
  pending_change_orders integer, open_problems integer, light text, risk integer
) language sql stable security definer set search_path = public as $$
  select w.id, p.id, b.id, b.trading_name, f.name, p.title,
         st.ord, st.name_key, public.work_progress_pct(w.id), d.delay, d.dev,
         (select count(*) from public.change_orders c where c.work_id = w.id and c.status = 'sent')::int,
         (select count(*) from public.site_entries s where s.work_id = w.id and s.kind = 'problem' and s.status <> 'resolved')::int,
         public.work_light(d.delay, d.dev),
         (d.delay * 2 + greatest(d.dev, 0)::int * 3
          + 5 * (select count(*) from public.site_entries s where s.work_id = w.id and s.kind = 'problem' and s.status <> 'resolved')::int
          + 2 * (select count(*) from public.change_orders c where c.work_id = w.id and c.status = 'sent')::int)
  from public.site_works w
  join public.projects p on p.id = w.project_id
  join public.builders b on b.id = w.builder_id
  join public.families f on f.id = p.family_id
  cross join lateral (select public.work_delay_days(w.id) as delay, public.work_deviation_pct(w.id) as dev) d
  left join lateral (
    select s.ord, s.name_key from public.project_stages s where s.project_id = p.id and s.status <> 'paid'
    order by s.ord limit 1
  ) st on true
  where public.is_area_admin('build')
  order by 15 desc, 9;
$$;

-- ---------------------------------------------------------------------------
-- Equipa de obra: a obra de hoje (sem valores nem dados da família)
-- ---------------------------------------------------------------------------
create or replace function public.crew_today()
returns table (
  work_id uuid, title text, municipality text, today_task text, crew_member_id uuid, member_name text,
  is_lead boolean, builder_name text, checked_in_at timestamptz
) language sql stable security definer set search_path = public as $$
  select w.id, coalesce(p.title, e.name), coalesce(p.municipality, e.municipality),
         case when w.today_task_on = current_date then w.today_task end,
         m.id, m.name, m.lead, b.trading_name,
         (select t.started_at from public.time_entries t where t.crew_member_id = m.id and t.work_id = w.id
            and t.ended_at is null and t.day = current_date order by t.started_at desc limit 1)
  from public.crew_members m
  join public.crew_assignments a on a.crew_member_id = m.id
  join public.site_works w on w.id = a.work_id and w.active
  join public.builders b on b.id = m.builder_id
  left join public.projects p on p.id = w.project_id
  left join public.external_projects e on e.id = w.external_project_id
  where m.user_id = auth.uid() and m.active and public.has_role('build', array['site_worker'])
  order by w.created_at;
$$;

-- Cheguei / Saí. Idempotente (client_ref), para a fila sem rede reenviar sem duplicar.
create or replace function public.crew_clock(p_work_id uuid, p_kind text, p_at timestamptz, p_client_ref uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_member uuid := public.my_crew_member_id();
  v_at timestamptz := least(coalesce(p_at, now()), now() + interval '10 minutes');
  v_open public.time_entries;
  v_work public.site_works;
begin
  if v_member is null or not public.is_work_crew(p_work_id) or not public.is_work_writable(p_work_id) then
    raise exception 'site.err.notFound';
  end if;
  if p_kind not in ('in', 'out') then raise exception 'site.err.invalid'; end if;
  if p_client_ref is not null and exists (select 1 from public.time_entries where client_ref = p_client_ref) then
    return;
  end if;
  select * into v_work from public.site_works where id = p_work_id;
  select * into v_open from public.time_entries
  where crew_member_id = v_member and work_id = p_work_id and ended_at is null
  order by started_at desc limit 1;

  if p_kind = 'in' then
    if v_open.id is not null then
      update public.time_entries set ended_at = greatest(v_at, started_at) where id = v_open.id;
    end if;
    insert into public.time_entries (work_id, crew_member_id, day, started_at, chapter_key, client_ref)
    values (p_work_id, v_member, (v_at at time zone 'Europe/Lisbon')::date, v_at, v_work.labour_chapter_key, p_client_ref);
  else
    if v_open.id is null then raise exception 'site.err.notCheckedIn'; end if;
    update public.time_entries set ended_at = greatest(v_at, started_at) where id = v_open.id;
  end if;
end $$;
revoke execute on function public.crew_clock(uuid, text, timestamptz, uuid) from public, anon;

-- ---------------------------------------------------------------------------
-- Trabalhos a mais: enviar, aprovar, recusar
-- ---------------------------------------------------------------------------
create or replace function public.send_change_order(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v public.change_orders;
begin
  select * into v from public.change_orders where id = p_id for update;
  if v.id is null or not public.is_work_manager(v.work_id) or not public.is_work_writable(v.work_id) then
    raise exception 'site.err.notFound';
  end if;
  if v.status <> 'draft' then raise exception 'build.err.transition'; end if;
  perform set_config('app.internal', 'on', true);
  update public.change_orders set status = 'sent', sent_at = now() where id = p_id;
  perform set_config('app.internal', 'off', true);
end $$;
revoke execute on function public.send_change_order(uuid) from public, anon;

create or replace function public.decide_change_order(p_id uuid, p_decision text, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v public.change_orders; v_work public.site_works; v_project public.projects;
begin
  select * into v from public.change_orders where id = p_id for update;
  select * into v_work from public.site_works where id = v.work_id;
  select * into v_project from public.projects where id = v_work.project_id for update;
  if v.id is null or v_project.id is null or not public.is_family_member(v_project.family_id)
     or not public.has_role('build', array['family']) then
    raise exception 'site.err.notFound';
  end if;
  if v.status <> 'sent' then raise exception 'build.err.transition'; end if;
  if p_decision not in ('approved', 'refused') then raise exception 'site.err.invalid'; end if;

  perform set_config('app.internal', 'on', true);
  update public.change_orders
  set status = p_decision, decided_by = auth.uid(), decided_at = now(),
      refusal_reason = case when p_decision = 'refused' then nullif(btrim(p_reason), '') end
  where id = p_id;
  perform set_config('app.internal', 'off', true);

  if p_decision = 'approved' then
    -- Contrato, prazo da Casa Garantida (obra e etapas por acabar) e plano de custos.
    update public.projects
    set contract_value_cents = contract_value_cents + v.amount_cents,
        due_on = case when due_on is not null then due_on + v.extra_days end
    where id = v_project.id;
    if v.extra_days > 0 then
      update public.project_stages set planned_end_on = planned_end_on + v.extra_days
      where project_id = v_project.id and status <> 'paid' and planned_end_on is not null;
    end if;
    insert into public.cost_plan_lines (work_id, chapter_key, budget_cents) values (v.work_id, v.chapter_key, v.amount_cents)
    on conflict (work_id, chapter_key) do update set budget_cents = public.cost_plan_lines.budget_cents + excluded.budget_cents;

    insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
    values (auth.uid(), 'change_order_applied', 'projects', v_project.id,
            jsonb_build_object('contract_value_cents', v_project.contract_value_cents, 'due_on', v_project.due_on),
            jsonb_build_object('contract_value_cents', v_project.contract_value_cents + v.amount_cents,
                               'due_on', v_project.due_on + v.extra_days, 'change_order_id', v.id));
  end if;
end $$;
revoke execute on function public.decide_change_order(uuid, text, text) from public, anon;

-- ---------------------------------------------------------------------------
-- Pagamento de etapas com trabalhos a mais: o valor que falta do contrato é repartido pelas etapas por pagar,
-- na proporção das suas %. Sem trabalhos a mais aprovados fica exatamente como antes (contrato × %).
-- ---------------------------------------------------------------------------
create or replace function public.stage_gross_cents(p_stage_id uuid)
returns bigint language plpgsql stable security definer set search_path = public as $$
declare v_stage public.project_stages; v_project public.projects; v_paid bigint; v_unpaid_pct numeric;
begin
  select * into v_stage from public.project_stages where id = p_stage_id;
  select * into v_project from public.projects where id = v_stage.project_id;
  if not exists (select 1 from public.change_orders c join public.site_works w on w.id = c.work_id
                 where w.project_id = v_project.id and c.status = 'approved') then
    return round(v_project.contract_value_cents * v_stage.pct / 100.0);
  end if;
  select coalesce(sum(m.amount_cents), 0) into v_paid from public.escrow_movements m
  where m.project_id = v_project.id and m.type in ('release', 'fee_success');
  select sum(pct) into v_unpaid_pct from public.project_stages
  where project_id = v_project.id and (status <> 'paid' or id = p_stage_id);
  if coalesce(v_unpaid_pct, 0) = 0 then return 0; end if;
  return round((v_project.contract_value_cents - v_paid) * v_stage.pct / v_unpaid_pct);
end $$;
revoke execute on function public.stage_gross_cents(uuid) from public, anon, authenticated;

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

  v_amount := public.stage_gross_cents(v_stage.id);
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
    insert into public.escrow_movements (project_id, stage_id, type, amount_cents)
    values (v_project.id, v_next.id, 'deposit', public.stage_gross_cents(v_next.id));
  end if;

  insert into public.family_messages (family_id, author_id, author_role, body, body_key, body_params, read_by_mediator_at)
  values (v_family.id, v_family.mediator_id, 'mediator', 'build.auto.stageApproved', 'build.auto.stageApproved',
          jsonb_build_object('stage', v_stage.name_key), now());

  update public.families
  set next_action_key = case when v_next.id is null then 'build.next.keys' else 'build.next.followStage' end,
      next_action_params = case when v_next.id is null then null else jsonb_build_object('n', v_next.ord) end
  where id = v_family.id;

  return v_amount;
end $$;

-- ---------------------------------------------------------------------------
-- Fiabilidade do construtor: ao pagar a última etapa, prazo e orçamento cumpridos sobem a nota; falhas descem.
-- ---------------------------------------------------------------------------
create or replace function public.project_completed_reliability()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_work uuid; v_delay int; v_dev numeric; v_builder uuid; v_before int; v_delta int;
begin
  if new.status <> 'paid' or old.status = 'paid'
     or exists (select 1 from public.project_stages where project_id = new.project_id and status <> 'paid') then
    return new;
  end if;
  select w.id, w.builder_id into v_work, v_builder from public.site_works w where w.project_id = new.project_id;
  if v_work is null then return new; end if;
  select greatest(0, current_date - p.due_on) into v_delay from public.projects p where p.id = new.project_id;
  v_delay := coalesce(v_delay, 0);
  v_dev := public.work_deviation_pct(v_work);
  v_delta := case when v_delay = 0 and v_dev <= 5 then 3
                  when v_delay > 7 or v_dev > 15 then -3 else 0 end;
  if v_delta = 0 then return new; end if;
  select reliability_score into v_before from public.builders where id = v_builder;
  perform set_config('app.internal', 'on', true);
  update public.builders set reliability_score = least(100, greatest(0, reliability_score + v_delta)) where id = v_builder;
  perform set_config('app.internal', 'off', true);
  insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
  values (public.current_actor(), 'reliability_from_project', 'builders', v_builder,
          jsonb_build_object('reliability_score', v_before),
          jsonb_build_object('reliability_score', least(100, greatest(0, v_before + v_delta)),
                             'project_id', new.project_id, 'delay_days', v_delay, 'deviation_pct', v_dev));
  return new;
end $$;
create trigger project_completed_reliability after update of status on public.project_stages
  for each row execute function public.project_completed_reliability();

-- ---------------------------------------------------------------------------
-- Equipa: entrada com código do construtor + PIN (só o servidor chama; bcrypt)
-- ---------------------------------------------------------------------------
create or replace function public.crew_find_by_pin(p_team_code text, p_pin text)
returns table (crew_member_id uuid, user_id uuid, email text)
language sql stable security definer set search_path = public, extensions as $$
  select m.id, m.user_id, u.email::text
  from public.builders b
  join public.crew_members m on m.builder_id = b.id and m.active
  join public.crew_credentials c on c.crew_member_id = m.id
  join auth.users u on u.id = m.user_id
  where b.team_code = upper(btrim(p_team_code)) and p_pin ~ '^[0-9]{6}$'
    and c.pin_hash = extensions.crypt(p_pin, c.pin_hash)
  limit 1;
$$;
revoke execute on function public.crew_find_by_pin(text, text) from public, anon, authenticated;

-- Grava o PIN (novo ou reposto). Devolve false se outra pessoa do mesmo construtor já usa este PIN.
create or replace function public.crew_set_pin(p_crew_member_id uuid, p_pin text)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
declare v_builder uuid;
begin
  if p_pin !~ '^[0-9]{6}$' then raise exception 'site.err.invalid'; end if;
  select builder_id into v_builder from public.crew_members where id = p_crew_member_id;
  if exists (select 1 from public.crew_credentials c where c.builder_id = v_builder
             and c.crew_member_id <> p_crew_member_id and c.pin_hash = extensions.crypt(p_pin, c.pin_hash)) then
    return false;
  end if;
  insert into public.crew_credentials (crew_member_id, builder_id, pin_hash)
  values (p_crew_member_id, v_builder, extensions.crypt(p_pin, extensions.gen_salt('bf', 8)))
  on conflict (crew_member_id) do update set pin_hash = excluded.pin_hash, updated_at = now();
  return true;
end $$;
revoke execute on function public.crew_set_pin(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Plano: estado para a interface (construtor) e resumo para a Direção
-- ---------------------------------------------------------------------------
create or replace function public.my_plan()
returns table (
  builder_id uuid, plan text, status text, is_pro boolean, trial_used boolean, trial_ends_at timestamptz,
  current_period_end timestamptz, ends_at timestamptz, has_stripe boolean, price_cents integer, trial_days integer,
  free_max_works integer, free_max_crew integer, active_works integer, crew_count integer
) language sql stable security definer set search_path = public as $$
  select b.id, coalesce(s.plan, 'free'), coalesce(s.status, 'active'), public.is_builder_pro(b.id),
         coalesce(s.trial_used, false), s.trial_ends_at, s.current_period_end, s.ends_at,
         s.stripe_subscription_id is not null,
         coalesce((public.plan_settings() ->> 'proMonthlyCents')::int, 2900),
         coalesce((public.plan_settings() ->> 'proTrialDays')::int, 30),
         coalesce((public.plan_settings() ->> 'freeMaxWorks')::int, 2),
         coalesce((public.plan_settings() ->> 'freeMaxCrew')::int, 3),
         (select count(*) from public.site_works w where w.builder_id = b.id and w.active)::int,
         (select count(*) from public.crew_members m where m.builder_id = b.id and m.active)::int
  from public.builders b
  left join public.builder_subscriptions s on s.builder_id = b.id
  where b.id = public.my_builder_id() and public.is_builder_manager(b.id);
$$;

create or replace function public.pro_subscriptions_summary()
returns table (pro_active integer, pro_trial integer, pro_past_due integer, pro_canceled integer, mrr_cents bigint, price_cents integer)
language sql stable security definer set search_path = public as $$
  select count(*) filter (where status = 'active')::int,
         count(*) filter (where status = 'trial' and trial_ends_at > now())::int,
         count(*) filter (where status = 'past_due')::int,
         count(*) filter (where status = 'canceled')::int,
         (count(*) filter (where status in ('active', 'past_due'))
            * coalesce((public.plan_settings() ->> 'proMonthlyCents')::int, 2900))::bigint,
         coalesce((public.plan_settings() ->> 'proMonthlyCents')::int, 2900)
  from public.builder_subscriptions
  where plan = 'pro' and public.is_superadmin();
$$;

-- Mudança de estado da subscrição (servidor: Stripe ou simulação). Escreve audit_log pelo trigger.
create or replace function public.set_builder_subscription(
  p_builder_id uuid, p_status text, p_actor uuid default null,
  p_period_end timestamptz default null, p_ends_at timestamptz default null,
  p_customer text default null, p_subscription text default null, p_simulated boolean default false
) returns void language plpgsql security definer set search_path = public as $$
declare v_days int := coalesce((public.plan_settings() ->> 'proTrialDays')::int, 30); v_old public.builder_subscriptions;
begin
  if p_status not in ('trial', 'active', 'past_due', 'canceled') then raise exception 'plan.err.invalid'; end if;
  perform set_config('app.actor_id', coalesce(p_actor::text, ''), true);
  select * into v_old from public.builder_subscriptions where builder_id = p_builder_id for update;
  if p_status = 'trial' and coalesce(v_old.trial_used, false) then raise exception 'plan.err.trialUsed'; end if;

  insert into public.builder_subscriptions (builder_id, plan, status, trial_used, trial_ends_at, current_period_end,
                                            ends_at, stripe_customer_id, stripe_subscription_id, simulated)
  values (p_builder_id, 'pro', p_status, p_status = 'trial',
          case when p_status = 'trial' then now() + make_interval(days => v_days) end,
          p_period_end, p_ends_at, p_customer, p_subscription, p_simulated)
  on conflict (builder_id) do update set
    plan = 'pro',
    status = excluded.status,
    trial_used = public.builder_subscriptions.trial_used or excluded.trial_used,
    trial_ends_at = case when excluded.status = 'trial' then excluded.trial_ends_at else public.builder_subscriptions.trial_ends_at end,
    current_period_end = coalesce(excluded.current_period_end, public.builder_subscriptions.current_period_end),
    ends_at = case when excluded.status = 'canceled' then coalesce(excluded.ends_at, public.builder_subscriptions.current_period_end, now()) end,
    stripe_customer_id = coalesce(excluded.stripe_customer_id, public.builder_subscriptions.stripe_customer_id),
    stripe_subscription_id = coalesce(excluded.stripe_subscription_id, public.builder_subscriptions.stripe_subscription_id),
    simulated = excluded.simulated;

  if p_status = 'past_due' and coalesce(v_old.status, '') <> 'past_due' then
    perform public.notify_builder_managers(p_builder_id, 'notif.proPaymentFailed', '{}'::jsonb, '/construir/construtor/plano');
  end if;
end $$;
revoke execute on function public.set_builder_subscription(uuid, text, uuid, timestamptz, timestamptz, text, text, boolean)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Obra externa (Pro): obra + etapas próprias numa transação
-- ---------------------------------------------------------------------------
create or replace function public.create_external_project(
  p_name text, p_client_name text, p_address text, p_municipality text, p_value_cents bigint,
  p_starts_on date, p_due_on date, p_stages jsonb
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_builder uuid := public.my_builder_id(); v_id uuid; v_work uuid;
begin
  if v_builder is null or not public.is_builder_manager(v_builder) then raise exception 'site.err.notFound'; end if;
  if not public.is_builder_pro(v_builder) then raise exception 'plan.err.proOnly'; end if;
  if p_value_cents is null or p_value_cents <= 0 then raise exception 'site.err.value'; end if;
  if jsonb_typeof(p_stages) <> 'array' or jsonb_array_length(p_stages) = 0
     or (select sum((s ->> 'pct')::int) from jsonb_array_elements(p_stages) s) <> 100 then
    raise exception 'site.err.stagesPct';
  end if;
  insert into public.external_projects (builder_id, name, client_name, address, municipality, contract_value_cents,
                                        starts_on, due_on, created_by)
  values (v_builder, btrim(p_name), nullif(btrim(p_client_name), ''), nullif(btrim(p_address), ''),
          nullif(btrim(p_municipality), ''), p_value_cents, p_starts_on, p_due_on, auth.uid())
  returning id into v_id;
  insert into public.external_project_stages (external_project_id, ord, name, pct, planned_end_on, status)
  select v_id, s.ord::int, btrim(s.v ->> 'name'), (s.v ->> 'pct')::int, nullif(s.v ->> 'planned_end_on', '')::date,
         case when s.ord = 1 then 'in_progress' else 'pending' end
  from jsonb_array_elements(p_stages) with ordinality as s(v, ord);
  return v_id;
end $$;
revoke execute on function public.create_external_project(text, text, text, text, bigint, date, date, jsonb) from public, anon;

-- ---------------------------------------------------------------------------
-- Avisos automáticos (o envio push é feito à parte, a partir desta tabela)
-- ---------------------------------------------------------------------------
create or replace function public.site_entries_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_builder uuid; v_title text;
begin
  if new.kind = 'photo' then return new; end if;
  select w.builder_id, coalesce(p.title, e.name) into v_builder, v_title
  from public.site_works w left join public.projects p on p.id = w.project_id
  left join public.external_projects e on e.id = w.external_project_id where w.id = new.work_id;
  perform public.notify_builder_managers(v_builder,
    case when new.kind = 'problem' then 'notif.siteProblem' else 'notif.siteMissingMaterial' end,
    jsonb_build_object('work', v_title, 'who', (select name from public.profiles where id = new.author_id),
                       'text', left(coalesce(new.body, ''), 120), 'work_id', new.work_id),
    '/construir/construtor/hoje?obra=' || new.work_id);
  return new;
end $$;
create trigger site_entries_notify after insert on public.site_entries
  for each row execute function public.site_entries_notify();

create or replace function public.change_orders_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_work public.site_works; v_project public.projects;
begin
  if new.status is not distinct from old.status then return new; end if;
  select * into v_work from public.site_works where id = new.work_id;
  select * into v_project from public.projects where id = v_work.project_id;
  if new.status = 'sent' then
    insert into public.notifications (user_id, kind, params, url)
    select fm.user_id, 'notif.changeOrderSent',
           jsonb_build_object('text', left(new.description, 120), 'amount_cents', new.amount_cents, 'days', new.extra_days),
           '/construir/familia/obra'
    from public.family_members fm where fm.family_id = v_project.family_id;
  elsif new.status in ('approved', 'refused') then
    perform public.notify_builder_managers(v_work.builder_id,
      case when new.status = 'approved' then 'notif.changeOrderApproved' else 'notif.changeOrderRefused' end,
      jsonb_build_object('text', left(new.description, 120), 'work', v_project.title, 'work_id', new.work_id),
      '/construir/construtor/gestao/' || new.work_id);
  end if;
  return new;
end $$;
create trigger change_orders_notify after update of status on public.change_orders
  for each row execute function public.change_orders_notify();

-- Trabalhos a mais sem resposta há 3 dias: aviso à mediadora (uma vez). Chamado todos os dias (ver migração de push).
create or replace function public.remind_stale_change_orders()
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  with stale as (
    update public.change_orders c set reminded_at = now()
    where c.status = 'sent' and c.reminded_at is null and c.sent_at < now() - interval '3 days'
    returning c.id, c.work_id, c.description
  )
  insert into public.notifications (user_id, kind, params, url)
  select f.mediator_id, 'notif.changeOrderStale',
         jsonb_build_object('family', f.name, 'text', left(s.description, 120)),
         '/construir/mediadora/familias'
  from stale s join public.site_works w on w.id = s.work_id
  join public.projects p on p.id = w.project_id join public.families f on f.id = p.family_id
  where f.mediator_id is not null;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.remind_stale_change_orders() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Auditoria
-- ---------------------------------------------------------------------------
create trigger change_orders_audit_insert after insert on public.change_orders
  for each row execute function public.audit_build();
create trigger change_orders_audit_status after update on public.change_orders
  for each row when (old.status is distinct from new.status) execute function public.audit_build();
create trigger builder_subscriptions_audit after insert or update on public.builder_subscriptions
  for each row execute function public.audit_build();
create trigger crew_members_audit after insert or update on public.crew_members
  for each row execute function public.audit_build();
create trigger external_projects_audit after insert on public.external_projects
  for each row execute function public.audit_build();
create trigger expenses_audit_confirm after update on public.expenses
  for each row when (old.status is distinct from new.status) execute function public.audit_build();

-- ---------------------------------------------------------------------------
-- Execução: utilizadores autenticados (as funções verificam quem chama)
-- ---------------------------------------------------------------------------
revoke execute on function public.work_money(uuid) from public, anon;
revoke execute on function public.work_budget_vs_actual(uuid) from public, anon;
revoke execute on function public.my_works() from public, anon;
revoke execute on function public.admin_works_health() from public, anon;
revoke execute on function public.crew_today() from public, anon;
revoke execute on function public.my_plan() from public, anon;
revoke execute on function public.pro_subscriptions_summary() from public, anon;
revoke execute on function public.work_deviation_pct(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Tempo real (o Realtime aplica o RLS)
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table
  public.notifications, public.site_entries, public.change_orders, public.time_entries, public.builder_subscriptions;

-- ---------------------------------------------------------------------------
-- Storage
--   fotos-obra   <work_id>/<ficheiro>: equipa e construtor enviam; o construtor lê tudo; quem enviou lê as suas;
--                família/mediadora/fiscal só as partilhadas (diário partilhado ou trabalho a mais enviado).
--   faturas-obra <work_id>/<ficheiro>: só o construtor.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-obra', 'fotos-obra', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic']),
       ('faturas-obra', 'faturas-obra', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'])
on conflict (id) do nothing;

create policy "fotos-obra: equipa e construtor enviam" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos-obra' and public.can_write_work_folder((storage.foldername(name))[1]));
create policy "fotos-obra: construtor, autor e partilhadas" on storage.objects for select to authenticated
  using (bucket_id = 'fotos-obra' and (
    public.is_work_manager_folder((storage.foldername(name))[1])
    or owner_id = auth.uid()::text
    or public.is_shared_work_photo(name)
  ));
create policy "faturas-obra: construtor envia" on storage.objects for insert to authenticated
  with check (bucket_id = 'faturas-obra' and public.is_work_manager_folder((storage.foldername(name))[1]));
create policy "faturas-obra: construtor lê" on storage.objects for select to authenticated
  using (bucket_id = 'faturas-obra' and public.is_work_manager_folder((storage.foldername(name))[1]));
create policy "faturas-obra: construtor apaga" on storage.objects for delete to authenticated
  using (bucket_id = 'faturas-obra' and public.is_work_manager_folder((storage.foldername(name))[1]));
