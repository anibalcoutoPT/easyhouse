-- =============================================================================
-- Etapa 4 — Construir: construtores, simulador, orçamentos normalizados, família.
-- Docs: 02 (matriz de acessos), 03 (modelo de dados), 08 (V.casa_familia_*, V.casa_construtor_*).
--
-- Também cria, só para leitura, as tabelas da Casa Garantida que o Início da família e o
-- "Rever com a Helena" precisam (family_messages, appointments, projects, project_stages).
-- Vistorias, caução e chat da mediadora chegam na Etapa 5.
--
-- Textos: catálogos guardam CHAVES (i18n). Dinheiro em cêntimos. Valores do simulador em settings.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Catálogos
-- ---------------------------------------------------------------------------
-- Soluções construtivas (SOL do protótipo). Preço de referência €/m², prazo, classe, consumo.
create table public.build_solutions (
  key text primary key,
  price_m2_cents integer not null check (price_m2_cents > 0),
  months integer not null check (months > 0),
  energy_class text not null,
  kwh_m2_year integer not null check (kwh_m2_year >= 0),
  sort integer not null default 0
);

-- Os 20 capítulos fixos do orçamento normalizado (CAPS). `share` = peso típico (só para sugestões).
create table public.quote_chapters (
  key text primary key,
  share numeric(4, 3) not null check (share >= 0),
  sort integer not null
);

insert into public.build_solutions (key, price_m2_cents, months, energy_class, kwh_m2_year, sort) values
  ('wood',        82000,  4,  'A+', 25, 1),
  ('lsf',         100000, 5,  'A+', 25, 2),
  ('modular',     122000, 5,  'A',  40, 3),
  ('traditional', 115000, 12, 'A',  40, 4),
  ('passive',     138000, 9,  'A+', 15, 5);

insert into public.quote_chapters (key, share, sort) values
  ('design',            0.05, 1),
  ('licensing',         0.02, 2),
  ('site_safety',       0.02, 3),
  ('earthworks',        0.03, 4),
  ('foundations',       0.08, 5),
  ('structure',         0.17, 6),
  ('roof',              0.07, 7),
  ('exterior_walls',    0.09, 8),
  ('interior_walls',    0.04, 9),
  ('transport',         0.03, 10),
  ('windows',           0.07, 11),
  ('electrical',        0.05, 12),
  ('plumbing_gas',      0.04, 13),
  ('heating_heat_pump', 0.05, 14),
  ('renewables',        0.03, 15),
  ('finishes',          0.06, 16),
  ('kitchen_bathrooms', 0.05, 17),
  ('landscaping',       0.02, 18),
  ('utility_connections', 0.01, 19),
  ('certification',     0.02, 20);

-- Simulador (valores de exemplo, editáveis pela Direção): fatores por distrito (REG), acabamento (ACAB),
-- custo fixo de projeto/licenças/ligações, intervalo ±% e preço da energia.
insert into public.settings (key, value) values
  ('build_simulator', '{
    "regions": {"Lisboa":1.12,"Porto":1.06,"Braga":0.98,"Coimbra":0.95,"Leiria":0.95,"Santarém":0.93,"Évora":0.9,"Faro":1.08},
    "finishes": {"basic":0.9,"medium":1,"superior":1.2},
    "fixedCostCents": 1300000,
    "rangePct": 8,
    "energyCentsPerKwh": 20,
    "extraForExcludedPct": 5
  }');

-- ---------------------------------------------------------------------------
-- Construtores
-- ---------------------------------------------------------------------------
create table public.builders (
  id uuid primary key default gen_random_uuid(),
  code text unique,
  trading_name text not null,
  nif text,
  municipality text not null,
  district text not null,
  solutions text[] not null default '{}',
  price_min_m2_cents integer not null check (price_min_m2_cents > 0),
  price_max_m2_cents integer not null,
  hourly_rate_cents integer not null default 0 check (hourly_rate_cents >= 0),
  next_start_date date,
  ongoing_works integer not null default 0 check (ongoing_works >= 0),
  team_size integer not null default 1 check (team_size >= 1),
  status text not null default 'pending' check (status in ('pending', 'active', 'suspended')),
  reliability_score integer not null default 0 check (reliability_score between 0 and 100),
  is_eco boolean not null default false,
  is_certified_guaranteed boolean not null default false,
  rating numeric(2, 1) not null default 0 check (rating between 0 and 5),
  reviews_count integer not null default 0,
  response_rate_pct integer not null default 100 check (response_rate_pct between 0 and 100),
  profile_views integer not null default 0,
  availability_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (price_max_m2_cents > price_min_m2_cents)
);
create index builders_status_district on public.builders (status, district);
create trigger builders_updated_at before update on public.builders
  for each row execute function public.set_updated_at();

create table public.builder_members (
  id uuid primary key default gen_random_uuid(),
  builder_id uuid not null references public.builders (id) on delete cascade,
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index builder_members_builder on public.builder_members (builder_id);

create table public.builder_documents (
  id uuid primary key default gen_random_uuid(),
  builder_id uuid not null references public.builders (id) on delete cascade,
  type text not null check (type in ('licence', 'insurance', 'id')),
  number text,
  classes text,
  valid_until date,
  file_key text,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'valid', 'rejected')),
  verified_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index builder_documents_builder on public.builder_documents (builder_id);
create trigger builder_documents_updated_at before update on public.builder_documents
  for each row execute function public.set_updated_at();

create table public.portfolio_works (
  id uuid primary key default gen_random_uuid(),
  builder_id uuid not null references public.builders (id) on delete cascade,
  typology text not null,
  area_m2 integer not null check (area_m2 > 0),
  solution text not null references public.build_solutions (key),
  municipality text,
  year integer not null,
  final_price_m2_cents integer not null check (final_price_m2_cents > 0),
  planned_months integer not null,
  actual_months integer not null,
  energy_class text,
  photos text[] not null default '{}',
  verified boolean not null default false,
  created_at timestamptz not null default now()
);
create index portfolio_works_builder on public.portfolio_works (builder_id, year desc);

create sequence if not exists public.eco_offer_ref_seq start 215;
create table public.eco_offers (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique default 'E-' || nextval('public.eco_offer_ref_seq'),
  builder_id uuid not null references public.builders (id) on delete cascade,
  solution text not null references public.build_solutions (key),
  typologies text not null check (length(trim(typologies)) > 0),
  price_m2_cents integer not null check (price_m2_cents > 0),
  has_precert boolean not null default false,
  checklist jsonb not null default '{}',
  level text check (level in ('eco', 'eco_plus', 'eco_verified')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index eco_offers_builder on public.eco_offers (builder_id);
create trigger eco_offers_updated_at before update on public.eco_offers
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Famílias
-- ---------------------------------------------------------------------------
create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  municipality text not null,
  district text not null,
  mediator_id uuid references public.profiles (id),
  stage integer not null default 0 check (stage between 0 and 5),
  next_action text,
  alert text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index families_mediator on public.families (mediator_id);
create trigger families_updated_at before update on public.families
  for each row execute function public.set_updated_at();

create table public.family_members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index family_members_family on public.family_members (family_id);

create table public.family_tasks (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  owner text not null check (owner in ('family', 'mediator')),
  due_date date,
  done boolean not null default false,
  done_at timestamptz,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index family_tasks_family on public.family_tasks (family_id, done, due_date);
create trigger family_tasks_updated_at before update on public.family_tasks
  for each row execute function public.set_updated_at();

create table public.family_messages (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  author_id uuid references public.profiles (id),
  author_role text not null check (author_role in ('family', 'mediator', 'system')),
  body text not null check (length(trim(body)) > 0),
  read_by_family_at timestamptz,
  read_by_mediator_at timestamptz,
  created_at timestamptz not null default now()
);
create index family_messages_family on public.family_messages (family_id, created_at);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  mediator_id uuid references public.profiles (id),
  starts_at timestamptz not null,
  subject text not null check (length(trim(subject)) > 0),
  created_at timestamptz not null default now()
);
create index appointments_family on public.appointments (family_id, starts_at);

create table public.family_documents (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  type_key text not null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'validated')),
  file_key text,
  file_name text,
  uploaded_by uuid references public.profiles (id),
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index family_documents_family on public.family_documents (family_id, sort);
create trigger family_documents_updated_at before update on public.family_documents
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Casa Garantida (só leitura nesta etapa; escrita na Etapa 5)
-- ---------------------------------------------------------------------------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  builder_id uuid not null references public.builders (id),
  title text not null,
  municipality text not null,
  district text not null,
  contract_value_cents bigint not null check (contract_value_cents > 0),
  mediation_fee_pct numeric(4, 2) not null,
  success_fee_pct numeric(4, 2) not null,
  guarantee_policy_ref text,
  escrow_ref text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index projects_family on public.projects (family_id);
create index projects_builder on public.projects (builder_id);
create trigger projects_updated_at before update on public.projects
  for each row execute function public.set_updated_at();

create table public.project_stages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  ord integer not null check (ord between 1 and 7),
  name_key text not null,
  pct integer not null check (pct between 0 and 100),
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'inspection', 'corrections', 'paid')),
  updated_at timestamptz not null default now(),
  unique (project_id, ord)
);
create trigger project_stages_updated_at before update on public.project_stages
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Pedidos de orçamento de obra, orçamentos normalizados e avaliações
-- ---------------------------------------------------------------------------
create sequence if not exists public.quote_request_ref_seq start 1052;
create table public.quote_requests (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique default 'P-' || nextval('public.quote_request_ref_seq'),
  family_id uuid not null references public.families (id) on delete cascade,
  builder_id uuid not null references public.builders (id),
  typology text not null check (typology in ('annex_t0', 't1', 't2', 't3', 't4')),
  area_m2 integer not null check (area_m2 between 20 and 400),
  solution text not null references public.build_solutions (key),
  district text not null,
  budget_min_cents bigint not null check (budget_min_cents > 0),
  budget_max_cents bigint not null,
  has_pip boolean not null default false,
  status text not null default 'sent' check (status in ('sent', 'quoted', 'accepted', 'declined')),
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (budget_max_cents >= budget_min_cents)
);
create index quote_requests_family on public.quote_requests (family_id, created_at desc);
create index quote_requests_builder on public.quote_requests (builder_id, status);
create trigger quote_requests_updated_at before update on public.quote_requests
  for each row execute function public.set_updated_at();

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  quote_request_id uuid not null unique references public.quote_requests (id) on delete cascade,
  builder_id uuid not null references public.builders (id),
  weeks integer not null check (weeks between 1 and 260),
  valid_until date not null,
  total_turnkey_cents bigint not null check (total_turnkey_cents >= 0),
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create table public.quote_lines (
  quote_id uuid not null references public.quotes (id) on delete cascade,
  chapter_key text not null references public.quote_chapters (key),
  state text not null check (state in ('included', 'excluded', 'optional')),
  amount_cents bigint not null default 0 check (amount_cents >= 0),
  primary key (quote_id, chapter_key)
);

create table public.builder_reviews (
  id uuid primary key default gen_random_uuid(),
  builder_id uuid not null references public.builders (id) on delete cascade,
  family_id uuid references public.families (id) on delete set null,
  quote_request_id uuid unique references public.quote_requests (id) on delete set null,
  author_id uuid references public.profiles (id),
  author_label text,                -- "Ana C."; nulo = "Família verificada" (i18n)
  quality smallint not null check (quality between 1 and 5),
  schedule smallint not null check (schedule between 1 and 5),
  price smallint not null check (price between 1 and 5),
  communication smallint not null check (communication between 1 and 5),
  body text,
  status text not null default 'published' check (status in ('published', 'hidden')),
  reply text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index builder_reviews_builder on public.builder_reviews (builder_id, created_at desc);
create trigger builder_reviews_updated_at before update on public.builder_reviews
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Funções de acesso (security definer: evitam recursão de RLS)
-- ---------------------------------------------------------------------------
create or replace function public.is_builder_member(p_builder_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.builder_members where builder_id = p_builder_id and user_id = auth.uid());
$$;

create or replace function public.my_builder_id()
returns uuid language sql stable security definer set search_path = public as $$
  select builder_id from public.builder_members where user_id = auth.uid();
$$;

create or replace function public.is_family_member(p_family_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.family_members where family_id = p_family_id and user_id = auth.uid());
$$;

create or replace function public.my_family_id()
returns uuid language sql stable security definer set search_path = public as $$
  select family_id from public.family_members where user_id = auth.uid();
$$;

create or replace function public.is_family_mediator(p_family_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.families where id = p_family_id and mediator_id = auth.uid())
     and public.has_role('build', array['mediator']);
$$;

-- Família (membro), a sua mediadora, ou administração de Construir / Direção (ler).
create or replace function public.can_see_family(p_family_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_family_member(p_family_id) or public.is_family_mediator(p_family_id) or public.is_area_admin('build');
$$;

-- Pasta de Storage "<family_id>/..." comparada como texto (não rebenta com nomes inválidos).
create or replace function public.can_see_family_folder(p_folder text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.families f where f.id::text = p_folder and public.can_see_family(f.id));
$$;

create or replace function public.can_see_quote_request(p_request_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.quote_requests r
    where r.id = p_request_id
      and (public.can_see_family(r.family_id) or public.is_builder_member(r.builder_id))
  );
$$;

-- Nome da mediadora para a família (o RLS de profiles não expõe email/telefone a terceiros).
create or replace function public.family_mediator(p_family_id uuid)
returns table (id uuid, name text) language sql stable security definer set search_path = public as $$
  select p.id, p.name from public.families f join public.profiles p on p.id = f.mediator_id
  where f.id = p_family_id and public.can_see_family(f.id);
$$;

-- ---------------------------------------------------------------------------
-- Auditoria
-- ---------------------------------------------------------------------------
create or replace function public.audit_build()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
  values (
    public.current_actor(),
    case when tg_op = 'INSERT' then 'insert'
         when tg_op = 'UPDATE' and (to_jsonb(new) ? 'status') then 'status:' || (to_jsonb(new) ->> 'status')
         else lower(tg_op) end,
    tg_table_name,
    new.id,
    case when tg_op = 'UPDATE' then to_jsonb(old) end,
    to_jsonb(new)
  );
  return new;
end $$;

create trigger quote_requests_audit_insert after insert on public.quote_requests
  for each row execute function public.audit_build();
create trigger quote_requests_audit_status after update on public.quote_requests
  for each row when (old.status is distinct from new.status) execute function public.audit_build();
create trigger quotes_audit after insert on public.quotes
  for each row execute function public.audit_build();
create trigger eco_offers_audit_insert after insert on public.eco_offers
  for each row execute function public.audit_build();
create trigger eco_offers_audit_status after update on public.eco_offers
  for each row when (old.status is distinct from new.status) execute function public.audit_build();
create trigger builders_audit_status after update on public.builders
  for each row when (old.status is distinct from new.status) execute function public.audit_build();
create trigger builder_reviews_audit after update on public.builder_reviews
  for each row when (old.status is distinct from new.status) execute function public.audit_build();
create trigger family_documents_audit after update on public.family_documents
  for each row when (old.status is distinct from new.status) execute function public.audit_build();

-- ---------------------------------------------------------------------------
-- Guardas de colunas
-- ---------------------------------------------------------------------------
-- O construtor só altera a disponibilidade e o intervalo de preços (V.casa_construtor_perfil).
create or replace function public.builders_guard()
returns trigger language plpgsql as $$
begin
  if auth.uid() is null or public.is_area_admin('build') or current_setting('app.internal', true) = 'on' then
    return new;
  end if;
  if new.trading_name is distinct from old.trading_name or new.nif is distinct from old.nif
     or new.district is distinct from old.district or new.municipality is distinct from old.municipality
     or new.solutions is distinct from old.solutions or new.status is distinct from old.status
     or new.reliability_score is distinct from old.reliability_score or new.is_eco is distinct from old.is_eco
     or new.is_certified_guaranteed is distinct from old.is_certified_guaranteed or new.rating is distinct from old.rating
     or new.reviews_count is distinct from old.reviews_count or new.profile_views is distinct from old.profile_views
     or new.response_rate_pct is distinct from old.response_rate_pct or new.code is distinct from old.code then
    raise exception 'build.err.forbiddenField';
  end if;
  if new.next_start_date is distinct from old.next_start_date and new.next_start_date < current_date then
    raise exception 'build.err.pastDate';
  end if;
  new.availability_updated_at := now();
  return new;
end $$;
create trigger builders_guard before update on public.builders
  for each row execute function public.builders_guard();

-- Avaliações: o construtor só responde; a administração modera (status).
create or replace function public.builder_reviews_guard()
returns trigger language plpgsql as $$
begin
  if auth.uid() is null or public.is_area_admin('build') or current_setting('app.internal', true) = 'on' then
    return new;
  end if;
  if (to_jsonb(new) - 'reply' - 'updated_at') is distinct from (to_jsonb(old) - 'reply' - 'updated_at') then
    raise exception 'build.err.forbiddenField';
  end if;
  return new;
end $$;
create trigger builder_reviews_guard before update on public.builder_reviews
  for each row execute function public.builder_reviews_guard();

-- ---------------------------------------------------------------------------
-- Operações (RPC). Validam e escrevem no servidor; o browser nunca envia totais nem estados.
-- ---------------------------------------------------------------------------

-- Família pede orçamento a um construtor ativo (pedidoForm / data-a="pedir").
create or replace function public.create_build_quote_request(
  p_builder_id uuid, p_typology text, p_area_m2 integer, p_solution text,
  p_budget_min_cents bigint, p_budget_max_cents bigint
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_family uuid := public.my_family_id();
  v_builder public.builders;
  v_id uuid; v_ref text;
begin
  if v_family is null or not public.has_role('build', array['family']) then
    raise exception 'build.err.notFamily';
  end if;
  select * into v_builder from public.builders where id = p_builder_id;
  if v_builder.id is null or v_builder.status <> 'active' then
    raise exception 'build.err.builderUnavailable';
  end if;
  if not (p_solution = any (v_builder.solutions)) then
    raise exception 'build.err.solution';
  end if;
  if p_area_m2 is null or p_area_m2 not between 20 and 400 then
    raise exception 'build.err.area';
  end if;
  if p_budget_min_cents is null or p_budget_max_cents is null or p_budget_min_cents <= 0
     or p_budget_max_cents < p_budget_min_cents then
    raise exception 'build.err.invalid';
  end if;
  insert into public.quote_requests (family_id, builder_id, typology, area_m2, solution, district,
                                     budget_min_cents, budget_max_cents, created_by)
  values (v_family, p_builder_id, p_typology, p_area_m2, p_solution, v_builder.district,
          p_budget_min_cents, p_budget_max_cents, auth.uid())
  returning id, ref into v_id, v_ref;
  return jsonb_build_object('id', v_id, 'ref', v_ref);
end $$;

-- Construtor envia o orçamento normalizado: os 20 capítulos, todos classificados (orcForm / orcEnviar).
-- p_lines: [{"chapter_key": "...", "state": "included|excluded|optional", "amount_cents": 123}]
create or replace function public.submit_build_quote(p_request_id uuid, p_weeks integer, p_lines jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_req public.quote_requests;
  v_quote uuid;
  v_total bigint;
begin
  select * into v_req from public.quote_requests where id = p_request_id for update;
  if v_req.id is null or not public.is_builder_member(v_req.builder_id) then
    raise exception 'build.err.notFound';
  end if;
  if v_req.status <> 'sent' then
    raise exception 'build.err.transition';
  end if;
  if p_weeks is null or p_weeks not between 1 and 260 then
    raise exception 'build.err.weeks';
  end if;
  if jsonb_typeof(p_lines) <> 'array' then
    raise exception 'build.err.invalid';
  end if;
  -- Exatamente os 20 capítulos, cada um uma vez, com estado válido e valor >= 0.
  if (select count(*) from jsonb_array_elements(p_lines)) <> (select count(*) from public.quote_chapters)
     or (select count(distinct l ->> 'chapter_key') from jsonb_array_elements(p_lines) l
         where l ->> 'chapter_key' in (select key from public.quote_chapters)) <> (select count(*) from public.quote_chapters)
     or exists (select 1 from jsonb_array_elements(p_lines) l
                where coalesce(l ->> 'state', '') not in ('included', 'excluded', 'optional')) then
    raise exception 'build.err.chapters';
  end if;
  if exists (select 1 from jsonb_array_elements(p_lines) l
             where jsonb_typeof(l -> 'amount_cents') <> 'number' or (l ->> 'amount_cents')::numeric < 0
                   or (l ->> 'amount_cents')::numeric <> trunc((l ->> 'amount_cents')::numeric)) then
    raise exception 'build.err.amount';
  end if;

  select coalesce(sum((l ->> 'amount_cents')::bigint), 0) into v_total
  from jsonb_array_elements(p_lines) l where l ->> 'state' = 'included';

  insert into public.quotes (quote_request_id, builder_id, weeks, valid_until, total_turnkey_cents, created_by)
  values (v_req.id, v_req.builder_id, p_weeks, current_date + 30, v_total, auth.uid())
  returning id into v_quote;

  insert into public.quote_lines (quote_id, chapter_key, state, amount_cents)
  select v_quote, l ->> 'chapter_key', l ->> 'state',
         case when l ->> 'state' = 'excluded' then 0 else (l ->> 'amount_cents')::bigint end
  from jsonb_array_elements(p_lines) l;

  update public.quote_requests set status = 'quoted' where id = v_req.id;
  return v_quote;
end $$;

-- Família aceita um orçamento recebido (data-a="aceitar").
create or replace function public.accept_build_quote(p_request_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_req public.quote_requests;
begin
  select * into v_req from public.quote_requests where id = p_request_id for update;
  if v_req.id is null or not public.is_family_member(v_req.family_id) then
    raise exception 'build.err.notFound';
  end if;
  if v_req.status <> 'quoted' then
    raise exception 'build.err.transition';
  end if;
  if exists (select 1 from public.quotes q where q.quote_request_id = v_req.id and q.valid_until < current_date) then
    raise exception 'build.err.expired';
  end if;
  update public.quote_requests set status = 'accepted' where id = v_req.id;
end $$;

-- Mensagem da família à sua mediadora ("Rever com a Helena", "Pedir opinião à Helena").
create or replace function public.send_family_message(p_body text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_family uuid := public.my_family_id(); v_id uuid;
begin
  if v_family is null then raise exception 'build.err.notFamily'; end if;
  if p_body is null or length(trim(p_body)) = 0 or length(p_body) > 4000 then raise exception 'build.err.invalid'; end if;
  insert into public.family_messages (family_id, author_id, author_role, body, read_by_family_at)
  values (v_family, auth.uid(), 'family', trim(p_body), now())
  returning id into v_id;
  return v_id;
end $$;

-- Família marca uma tarefa sua como feita (as da mediadora só a mediadora fecha).
create or replace function public.set_family_task_done(p_task_id uuid, p_done boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_task public.family_tasks;
begin
  select * into v_task from public.family_tasks where id = p_task_id for update;
  if v_task.id is null or not (public.is_family_member(v_task.family_id) or public.is_family_mediator(v_task.family_id)) then
    raise exception 'build.err.notFound';
  end if;
  if v_task.owner = 'mediator' and not public.is_family_mediator(v_task.family_id) then
    raise exception 'build.err.forbiddenField';
  end if;
  update public.family_tasks
  set done = coalesce(p_done, false), done_at = case when p_done then now() end
  where id = v_task.id;
end $$;

-- Família marca uma chamada com a mediadora (chamadaForm). Aparece na agenda da mediadora.
create or replace function public.book_mediator_call(p_starts_at timestamptz, p_subject text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_family public.families; v_id uuid;
begin
  select * into v_family from public.families where id = public.my_family_id();
  if v_family.id is null then raise exception 'build.err.notFamily'; end if;
  if p_starts_at is null or p_starts_at < now() then raise exception 'build.err.pastDate'; end if;
  if p_subject is null or length(trim(p_subject)) = 0 then raise exception 'build.err.invalid'; end if;
  insert into public.appointments (family_id, mediator_id, starts_at, subject)
  values (v_family.id, v_family.mediator_id, p_starts_at, trim(p_subject))
  returning id into v_id;
  return v_id;
end $$;

-- Família envia um documento (Storage privado "documentos-familia/<family_id>/..."): fica "Enviado".
create or replace function public.attach_family_document(p_type_key text, p_file_key text, p_file_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_family uuid := public.my_family_id(); v_id uuid;
begin
  if v_family is null then raise exception 'build.err.notFamily'; end if;
  if p_file_key is null or split_part(p_file_key, '/', 1) <> v_family::text then raise exception 'build.err.invalid'; end if;
  if p_type_key is null or p_type_key !~ '^[a-z_]+$' then raise exception 'build.err.invalid'; end if;
  select id into v_id from public.family_documents
  where family_id = v_family and type_key = p_type_key and status <> 'validated' and p_type_key <> 'other'
  order by sort limit 1;
  if v_id is null then
    insert into public.family_documents (family_id, type_key, status, file_key, file_name, uploaded_by, sort)
    values (v_family, p_type_key, 'sent', p_file_key, p_file_name, auth.uid(),
            coalesce((select max(sort) + 1 from public.family_documents where family_id = v_family), 1))
    returning id into v_id;
  else
    update public.family_documents
    set status = 'sent', file_key = p_file_key, file_name = p_file_name, uploaded_by = auth.uid()
    where id = v_id;
  end if;
  return v_id;
end $$;

-- Construtor submete uma oferta ECO: os 3 requisitos têm de estar cumpridos (ecoSub).
create or replace function public.submit_eco_offer(
  p_solution text, p_typologies text, p_price_m2_cents integer,
  p_has_precert boolean, p_has_checklist boolean, p_has_materials boolean
) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_builder uuid := public.my_builder_id(); v_id uuid; v_ref text;
begin
  if v_builder is null or not public.has_role('build', array['builder']) then raise exception 'build.err.notBuilder'; end if;
  if not (coalesce(p_has_precert, false) and coalesce(p_has_checklist, false) and coalesce(p_has_materials, false)) then
    raise exception 'build.err.ecoRequirements';
  end if;
  if not exists (select 1 from public.builders where id = v_builder and p_solution = any (solutions)) then
    raise exception 'build.err.solution';
  end if;
  if p_typologies is null or length(trim(p_typologies)) = 0 then raise exception 'build.err.invalid'; end if;
  if p_price_m2_cents is null or p_price_m2_cents <= 0 then raise exception 'build.err.amount'; end if;
  insert into public.eco_offers (builder_id, solution, typologies, price_m2_cents, has_precert, checklist)
  values (v_builder, p_solution, trim(p_typologies), p_price_m2_cents, true,
          jsonb_build_object('precert', true, 'included_list', true, 'eco_materials', true))
  returning id, ref into v_id, v_ref;
  return jsonb_build_object('id', v_id, 'ref', v_ref);
end $$;

-- Visualização de um perfil por uma família ("Visualizações (30 dias)" no painel do construtor).
create or replace function public.record_builder_view(p_builder_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role('build', array['family']) then return; end if;
  perform set_config('app.internal', 'on', true);
  update public.builders set profile_views = profile_views + 1 where id = p_builder_id and status = 'active';
  perform set_config('app.internal', '', true);
end $$;

-- Avaliação: só a família, sobre um orçamento seu aceite, uma vez. Atualiza a média do construtor.
create or replace function public.builder_reviews_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_req public.quote_requests;
begin
  if auth.uid() is null then return new; end if; -- seed
  select * into v_req from public.quote_requests where id = new.quote_request_id;
  if v_req.id is null or v_req.status <> 'accepted' or not public.is_family_member(v_req.family_id) then
    raise exception 'build.err.reviewNotAllowed';
  end if;
  new.builder_id := v_req.builder_id;
  new.family_id := v_req.family_id;
  new.author_id := auth.uid();
  new.author_label := coalesce((select nullif(trim(split_part(name, ' ', 1) || ' ' ||
                         coalesce(left(nullif(split_part(name, ' ', 2), ''), 1) || '.', '')), '')
                       from public.profiles where id = auth.uid()), null);
  new.status := 'published';
  new.reply := null;
  return new;
end $$;
create trigger builder_reviews_before_insert before insert on public.builder_reviews
  for each row execute function public.builder_reviews_before_insert();

create or replace function public.builder_reviews_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_avg numeric := (new.quality + new.schedule + new.price + new.communication) / 4.0;
begin
  if auth.uid() is null then return new; end if; -- seed: a média já vem do protótipo
  perform set_config('app.internal', 'on', true);
  update public.builders
  set rating = round((rating * reviews_count + v_avg) / (reviews_count + 1), 1),
      reviews_count = reviews_count + 1
  where id = new.builder_id;
  perform set_config('app.internal', '', true);
  return new;
end $$;
create trigger builder_reviews_after_insert after insert on public.builder_reviews
  for each row execute function public.builder_reviews_after_insert();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.build_solutions enable row level security;
alter table public.quote_chapters enable row level security;
alter table public.builders enable row level security;
alter table public.builder_members enable row level security;
alter table public.builder_documents enable row level security;
alter table public.portfolio_works enable row level security;
alter table public.eco_offers enable row level security;
alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.family_tasks enable row level security;
alter table public.family_messages enable row level security;
alter table public.appointments enable row level security;
alter table public.family_documents enable row level security;
alter table public.projects enable row level security;
alter table public.project_stages enable row level security;
alter table public.quote_requests enable row level security;
alter table public.quotes enable row level security;
alter table public.quote_lines enable row level security;
alter table public.builder_reviews enable row level security;

-- Catálogos
create policy "autenticados leem soluções" on public.build_solutions for select to authenticated using (true);
create policy "autenticados leem capítulos" on public.quote_chapters for select to authenticated using (true);

-- Construtores: ativos para quem trabalha em Construir; o seu perfil para o construtor; tudo para admin/Direção.
create policy "ler construtores" on public.builders for select to authenticated using (
  (status = 'active' and public.has_role('build', array['family', 'mediator', 'inspector', 'builder']))
  or public.is_builder_member(id)
  or public.is_area_admin('build')
);
create policy "construtor edita o seu perfil" on public.builders for update to authenticated
  using (public.is_builder_member(id)) with check (public.is_builder_member(id));
create policy "admin de Construir gere construtores" on public.builders for all to authenticated
  using (public.is_area_admin('build')) with check (public.is_area_admin('build'));

create policy "ver a própria ligação ou ser admin" on public.builder_members for select to authenticated
  using (user_id = auth.uid() or public.is_area_admin('build'));
create policy "admin de Construir gere ligações" on public.builder_members for all to authenticated
  using (public.is_area_admin('build')) with check (public.is_area_admin('build'));

create policy "ver documentos do construtor" on public.builder_documents for select to authenticated
  using (public.is_builder_member(builder_id) or public.is_area_admin('build'));
create policy "construtor envia documentos" on public.builder_documents for insert to authenticated
  with check (public.is_builder_member(builder_id) and verification_status = 'pending' and verified_by is null);
create policy "admin de Construir verifica documentos" on public.builder_documents for update to authenticated
  using (public.is_area_admin('build')) with check (public.is_area_admin('build'));

create policy "ler portefólio" on public.portfolio_works for select to authenticated using (
  public.is_builder_member(builder_id) or public.is_area_admin('build')
  or exists (select 1 from public.builders b where b.id = builder_id and b.status = 'active')
     and public.has_role('build', array['family', 'mediator', 'inspector', 'builder'])
);
create policy "construtor gere o seu portefólio" on public.portfolio_works for all to authenticated
  using (public.is_builder_member(builder_id) and not verified)
  with check (public.is_builder_member(builder_id) and not verified);
create policy "admin de Construir gere portefólios" on public.portfolio_works for all to authenticated
  using (public.is_area_admin('build')) with check (public.is_area_admin('build'));

-- Ofertas ECO: família e mediadora leem as aprovadas; o construtor as suas (cria por submit_eco_offer); admin valida.
create policy "ler ofertas ECO" on public.eco_offers for select to authenticated using (
  public.is_builder_member(builder_id) or public.is_area_admin('build')
  or (status = 'approved' and public.has_role('build', array['family', 'mediator']))
);
create policy "admin de Construir valida ofertas ECO" on public.eco_offers for update to authenticated
  using (public.is_area_admin('build')) with check (public.is_area_admin('build'));

-- Famílias e os seus dados: a família, a sua mediadora; admin de Construir e Direção leem.
create policy "ler família" on public.families for select to authenticated using (public.can_see_family(id));
create policy "mediadora atualiza as suas famílias" on public.families for update to authenticated
  using (public.is_family_mediator(id)) with check (public.is_family_mediator(id));

create policy "ler membros da família" on public.family_members for select to authenticated
  using (user_id = auth.uid() or public.can_see_family(family_id));

create policy "ler tarefas" on public.family_tasks for select to authenticated using (public.can_see_family(family_id));
create policy "mediadora cria tarefas" on public.family_tasks for insert to authenticated
  with check (public.is_family_mediator(family_id));

create policy "ler mensagens" on public.family_messages for select to authenticated using (public.can_see_family(family_id));

create policy "ler marcações da família" on public.appointments for select to authenticated using (
  public.can_see_family(family_id) or mediator_id = auth.uid()
);

create policy "ler documentos da família" on public.family_documents for select to authenticated
  using (public.can_see_family(family_id));
create policy "mediadora valida documentos" on public.family_documents for update to authenticated
  using (public.is_family_mediator(family_id)) with check (public.is_family_mediator(family_id));

-- Casa Garantida: família, mediadora, construtor da obra; admin/Direção.
create policy "ler obras" on public.projects for select to authenticated using (
  public.can_see_family(family_id) or public.is_builder_member(builder_id)
);
create policy "ler etapas" on public.project_stages for select to authenticated using (
  exists (select 1 from public.projects p where p.id = project_id
          and (public.can_see_family(p.family_id) or public.is_builder_member(p.builder_id)))
);

-- Pedidos e orçamentos: os seus (família), das suas famílias (mediadora), dirigidos a si (construtor), admin.
create policy "ler pedidos de orçamento de obra" on public.quote_requests for select to authenticated
  using (public.can_see_family(family_id) or public.is_builder_member(builder_id));
create policy "ler orçamentos" on public.quotes for select to authenticated
  using (public.can_see_quote_request(quote_request_id));
create policy "ler linhas de orçamento" on public.quote_lines for select to authenticated using (
  exists (select 1 from public.quotes q where q.id = quote_id and public.can_see_quote_request(q.quote_request_id))
);

-- Avaliações: publicadas para quem vê construtores; o autor, o construtor e o admin veem tudo das suas.
create policy "ler avaliações de construtores" on public.builder_reviews for select to authenticated using (
  (status = 'published' and public.has_role('build', array['family', 'mediator', 'inspector', 'builder']))
  or author_id = auth.uid() or public.is_builder_member(builder_id) or public.is_area_admin('build')
);
create policy "família avalia o orçamento aceite" on public.builder_reviews for insert to authenticated
  with check (public.has_role('build', array['family']));
create policy "construtor responde" on public.builder_reviews for update to authenticated
  using (public.is_builder_member(builder_id)) with check (public.is_builder_member(builder_id));
create policy "admin de Construir modera avaliações" on public.builder_reviews for update to authenticated
  using (public.is_area_admin('build')) with check (public.is_area_admin('build'));

-- Execução das RPC só por utilizadores autenticados.
revoke execute on function public.create_build_quote_request(uuid, text, integer, text, bigint, bigint) from public, anon;
revoke execute on function public.submit_build_quote(uuid, integer, jsonb) from public, anon;
revoke execute on function public.accept_build_quote(uuid) from public, anon;
revoke execute on function public.send_family_message(text) from public, anon;
revoke execute on function public.set_family_task_done(uuid, boolean) from public, anon;
revoke execute on function public.book_mediator_call(timestamptz, text) from public, anon;
revoke execute on function public.attach_family_document(text, text, text) from public, anon;
revoke execute on function public.submit_eco_offer(text, text, integer, boolean, boolean, boolean) from public, anon;
revoke execute on function public.record_builder_view(uuid) from public, anon;

-- ---------------------------------------------------------------------------
-- Tempo real (o Realtime aplica o RLS)
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table
  public.quote_requests, public.quotes, public.family_messages, public.family_tasks, public.appointments;

-- ---------------------------------------------------------------------------
-- Storage: documentos da família (privado). Caminho: <family_id>/<ficheiro>
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documentos-familia', 'documentos-familia', false, 20971520,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

create policy "documentos-familia: a família envia para a sua pasta" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'documentos-familia'
    and (storage.foldername(name))[1] = public.my_family_id()::text
    and public.has_role('build', array['family'])
  );
create policy "documentos-familia: família, mediadora e admin leem" on storage.objects for select to authenticated
  using (bucket_id = 'documentos-familia' and public.can_see_family_folder((storage.foldername(name))[1]));
