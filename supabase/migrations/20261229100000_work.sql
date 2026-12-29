-- Trabalho (Parte 2): perfis de quem procura trabalho, perfis profissionais (empresa ou por conta própria),
-- ofertas, respostas, referências e denúncias. Só base de dados, RLS e funções; os ecrãs vêm nas Partes 3 a 5.
--
--  * Área nova `work` em user_area_roles: worker (procuro trabalho), self_employed (por conta própria),
--    business (empresa). Os administradores do Trabalho são os de Construir e a Direção (is_work_admin()).
--  * Itens de lista por FK composta (list_key, item_id) → catalog_items, ON DELETE RESTRICT: um ofício é mesmo da
--    lista Ofícios. Ofícios e "inclui" de cada oferta em tabelas de ligação (o Postgres não aceita FK em arrays).
--    Os requisitos ficam em jsonb com as keys da lista "Requisitos" (validadas por trigger).
--  * Concelhos pelo código DICO (4 dígitos, municipalities.code). Valores em cêntimos.
--  * Nunca guardar nacionalidade, idade, género ou foto pessoal (há um teste de schema que o garante).
--  * As empresas nunca leem worker_profiles: só workers_for_offer() e as respostas às SUAS ofertas.
--    O contacto só passa quando o trabalhador o partilha (work_share_contact → response_contact).
--  * Erros como chaves de i18n (work.err.*).

-- ---------------------------------------------------------------------------
-- Área e papéis
-- ---------------------------------------------------------------------------
alter table public.user_area_roles drop constraint user_area_roles_area_check;
alter table public.user_area_roles add constraint user_area_roles_area_check check (area in ('build', 'services', 'work'));
alter table public.user_area_roles drop constraint valid_role;
alter table public.user_area_roles add constraint valid_role check (
  (area = 'build' and role in ('family', 'mediator', 'builder', 'inspector', 'admin', 'site_worker')) or
  (area = 'services' and role in ('client', 'professional', 'admin')) or
  (area = 'work' and role in ('worker', 'self_employed', 'business'))
);

-- Quem modera o Trabalho: admin de Construir ou Direção.
create or replace function public.is_work_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_superadmin() or public.has_role('build', array['admin']);
$$;

-- Definições (sem valor fixo no código: o salário mínimo define-o o admin; o seed local põe um valor de demonstração).
insert into public.settings (key, value) values ('verification_months', '6') on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Quem procura trabalho
-- ---------------------------------------------------------------------------
create table public.worker_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  display_name text not null check (length(btrim(display_name)) between 1 and 80),
  available_from date,
  languages text[] not null default '{}' check (cardinality(languages) <= 12),
  driving_licence text not null default 'none' check (driving_licence in ('none', 'b', 'c', 'ce')),
  safety_training boolean not null default false,
  safety_training_file text,
  about text check (about is null or length(about) <= 300),
  whole_district_id text references public.districts (code),
  visible boolean not null default true,
  consent_at timestamptz not null,
  last_active_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger worker_profiles_updated_at before update on public.worker_profiles
  for each row execute function public.set_updated_at();
create trigger worker_profiles_languages_check before insert or update on public.worker_profiles
  for each row execute function public.catalog_check_column('ui_languages', 'languages');

create table public.worker_trades (
  worker_id uuid not null references public.worker_profiles (user_id) on delete cascade,
  list_key text not null default 'trades' check (list_key = 'trades'),
  trade_id uuid not null,
  years smallint not null default 0 check (years between 0 and 60),
  primary key (worker_id, trade_id),
  foreign key (list_key, trade_id) references public.catalog_items (list_key, id) on delete restrict
);
create index worker_trades_trade on public.worker_trades (trade_id);

create table public.worker_areas (
  worker_id uuid not null references public.worker_profiles (user_id) on delete cascade,
  concelho_id text not null references public.municipalities (code),
  primary key (worker_id, concelho_id)
);
create index worker_areas_concelho on public.worker_areas (concelho_id);

create table public.worker_photos (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.worker_profiles (user_id) on delete cascade,
  path text not null check (length(path) between 1 and 300),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index worker_photos_worker on public.worker_photos (worker_id, sort_order);

-- Até 8 concelhos e até 6 fotos.
create or replace function public.work_limit_rows()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_n integer;
begin
  if tg_table_name = 'worker_areas' then
    select count(*) into v_n from public.worker_areas where worker_id = new.worker_id;
    if v_n >= 8 then raise exception 'work.err.tooManyAreas'; end if;
  else
    select count(*) into v_n from public.worker_photos where worker_id = new.worker_id;
    if v_n >= 6 then raise exception 'work.err.tooManyPhotos'; end if;
  end if;
  return new;
end $$;
create trigger worker_areas_limit before insert on public.worker_areas
  for each row execute function public.work_limit_rows();
create trigger worker_photos_limit before insert on public.worker_photos
  for each row execute function public.work_limit_rows();

-- ---------------------------------------------------------------------------
-- Perfis profissionais (empresa ou por conta própria)
-- ---------------------------------------------------------------------------
create table public.business_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('company', 'self_employed')),
  legal_name text not null check (length(btrim(legal_name)) between 2 and 160),
  nif text not null check (nif ~ '^[0-9]{9}$'),
  impic_number text check (impic_number is null or length(btrim(impic_number)) between 3 and 40),
  impic_kind text check (impic_kind in ('alvara', 'certificado')),
  insurance_policy_file text,
  insurance_insurer text check (insurance_insurer is null or length(btrim(insurance_insurer)) between 2 and 120),
  insurance_valid_until date,
  hq_concelho_id text references public.municipalities (code),
  phone text check (phone is null or length(btrim(phone)) between 6 and 30),
  email text check (email is null or email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  verification_status text not null default 'pending'
    check (verification_status in ('pending', 'verified', 'expired', 'rejected', 'suspended')),
  verified_by uuid references public.profiles (id) on delete set null,
  verified_at timestamptz,
  verification_notes text check (verification_notes is null or length(verification_notes) <= 1000),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A empresa precisa de IMPIC (alvará ou certificado); por conta própria é opcional.
  constraint business_impic check (kind = 'self_employed' or impic_number is not null),
  constraint business_impic_kind check ((impic_number is null) = (impic_kind is null))
);
create unique index business_profiles_nif on public.business_profiles (nif);
create trigger business_profiles_updated_at before update on public.business_profiles
  for each row execute function public.set_updated_at();

-- Os campos de verificação só os muda o admin. Se o dono mudar dados que foram verificados, volta a pendente.
create or replace function public.business_profiles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_work_admin() or auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.verification_status := 'pending';
    new.verified_by := null; new.verified_at := null; new.verification_notes := null; new.expires_at := null;
    return new;
  end if;
  if (new.verification_status, new.verified_by, new.verified_at, new.verification_notes, new.expires_at)
     is distinct from (old.verification_status, old.verified_by, old.verified_at, old.verification_notes, old.expires_at) then
    raise exception 'work.err.verificationLocked';
  end if;
  if new.user_id <> old.user_id then raise exception 'work.err.forbidden'; end if;
  if (new.kind, new.legal_name, new.nif, new.impic_number, new.impic_kind,
      new.insurance_policy_file, new.insurance_insurer, new.insurance_valid_until)
     is distinct from (old.kind, old.legal_name, old.nif, old.impic_number, old.impic_kind,
      old.insurance_policy_file, old.insurance_insurer, old.insurance_valid_until)
     and old.verification_status in ('verified', 'expired', 'rejected') then
    new.verification_status := 'pending';
    new.verified_at := null; new.verified_by := null; new.expires_at := null;
  end if;
  return new;
end $$;
create trigger business_profiles_guard before insert or update on public.business_profiles
  for each row execute function public.business_profiles_guard();

-- Verificação válida: verificada e dentro do prazo.
create or replace function public.business_is_valid(p_business_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.business_profiles b
                 where b.id = p_business_id and b.verification_status = 'verified'
                   and b.expires_at is not null and b.expires_at > now());
$$;

-- Pode publicar: verificação válida e, para subempreitada, IMPIC.
create or replace function public.can_publish(p_business_id uuid, p_kind text default 'employment')
returns boolean language sql stable security definer set search_path = public as $$
  select public.business_is_valid(p_business_id)
     and (p_kind <> 'subcontract' or exists (
           select 1 from public.business_profiles b where b.id = p_business_id and b.impic_number is not null));
$$;

-- O que o público vê de um perfil profissional (sem contactos, sem ficheiros nem notas de verificação).
create view public.business_public as
  select id, kind, legal_name, nif, impic_number, impic_kind, verification_status, verified_at, expires_at
  from public.business_profiles;
grant select on public.business_public to anon, authenticated;

-- Papel na área `work` acompanha os perfis (o perfil profissional prevalece sobre "procuro trabalho").
create or replace function public.work_sync_role()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_role text;
begin
  if tg_table_name = 'business_profiles' then
    v_role := case new.kind when 'company' then 'business' else 'self_employed' end;
    insert into public.user_area_roles (user_id, area, role) values (new.user_id, 'work', v_role)
    on conflict (user_id, area) do update set role = excluded.role;
  else
    insert into public.user_area_roles (user_id, area, role) values (new.user_id, 'work', 'worker')
    on conflict (user_id, area) do nothing;
  end if;
  return new;
end $$;
create trigger business_profiles_role after insert or update of kind on public.business_profiles
  for each row execute function public.work_sync_role();
create trigger worker_profiles_role after insert on public.worker_profiles
  for each row execute function public.work_sync_role();

-- ---------------------------------------------------------------------------
-- Ofertas
-- ---------------------------------------------------------------------------
create table public.job_offers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business_profiles (id) on delete cascade,
  kind text not null check (kind in ('employment', 'subcontract')),
  vacancies integer not null default 1 check (vacancies between 1 and 50),
  concelho_id text not null references public.municipalities (code),
  start_date date not null,
  contract_type text check (contract_type in ('permanent', 'fixed_term')),
  duration_months integer check (duration_months between 1 and 60),
  schedule text check (schedule in ('full_time', 'part_time')),
  salary_min_cents integer check (salary_min_cents > 0),
  salary_max_cents integer check (salary_max_cents > 0),
  price_mode text check (price_mode in ('fixed', 'quote')),
  price_value_cents integer check (price_value_cents > 0),
  -- {"licence_c": true, "safety_training": true, "min_experience": 3} — keys da lista "Requisitos"
  requirements jsonb not null default '{}'::jsonb check (jsonb_typeof(requirements) = 'object'),
  notes text check (notes is null or length(notes) <= 500),
  status text not null default 'draft'
    check (status in ('draft', 'pending_review', 'published', 'paused', 'closed', 'rejected')),
  review_reason text check (review_reason is null or length(review_reason) <= 500),
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  constraint job_offer_salary_range check (salary_min_cents is null or salary_max_cents is null or salary_min_cents <= salary_max_cents),
  constraint job_offer_employment check (kind <> 'employment' or (
    contract_type is not null and schedule is not null and salary_min_cents is not null and salary_max_cents is not null
    and price_mode is null and price_value_cents is null)),
  constraint job_offer_fixed_term check (contract_type is distinct from 'fixed_term' or duration_months is not null),
  constraint job_offer_subcontract check (kind <> 'subcontract' or (
    price_mode is not null and contract_type is null and salary_min_cents is null and salary_max_cents is null
    and (price_mode = 'quote' or price_value_cents is not null)))
);
create index job_offers_business on public.job_offers (business_id, status);
create index job_offers_published on public.job_offers (status, start_date) where status = 'published';
create trigger job_offers_updated_at before update on public.job_offers
  for each row execute function public.set_updated_at();
create trigger job_offers_requirements_check before insert or update on public.job_offers
  for each row execute function public.catalog_check_column('job_requirements', 'requirements');

create table public.job_offer_trades (
  offer_id uuid not null references public.job_offers (id) on delete cascade,
  list_key text not null default 'trades' check (list_key = 'trades'),
  trade_id uuid not null,
  primary key (offer_id, trade_id),
  foreign key (list_key, trade_id) references public.catalog_items (list_key, id) on delete restrict
);
create index job_offer_trades_trade on public.job_offer_trades (trade_id);

create table public.job_offer_includes (
  offer_id uuid not null references public.job_offers (id) on delete cascade,
  list_key text not null default 'job_includes' check (list_key = 'job_includes'),
  item_id uuid not null,
  primary key (offer_id, item_id),
  foreign key (list_key, item_id) references public.catalog_items (list_key, id) on delete restrict
);

-- Palavras proibidas encontradas num texto (nome em qualquer língua e sinónimos, sem acentos nem maiúsculas).
create or replace function public.work_banned_terms(p_text text)
returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct i.key), '{}')
  from public.catalog_items i
  cross join lateral (
    select value as term from jsonb_each_text(i.labels)
    union all select unnest(i.synonyms)) t
  where i.list_key = 'banned_terms' and i.active and length(btrim(t.term)) > 0
    and position(public.catalog_normalize(t.term) in public.catalog_normalize(p_text)) > 0;
$$;

-- Regras da oferta:
--  * salário mínimo (settings.min_wage_monthly_cents) em emprego, verificado quando o salário muda: uma mudança do
--    mínimo só vale para ofertas novas ou editadas;
--  * o dono só publica com verificação válida (e IMPIC em subempreitada); com palavras proibidas vai para revisão;
--  * aprovar (published a partir de pending_review) e rejeitar só o admin; o dono não mexe em review_reason.
create or replace function public.job_offers_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_admin boolean := public.is_work_admin() or auth.uid() is null;
  v_min integer;
  v_banned text[];
begin
  if new.kind = 'employment' and (tg_op = 'INSERT' or new.salary_min_cents is distinct from old.salary_min_cents) then
    select (value #>> '{}')::integer into v_min from public.settings where key = 'min_wage_monthly_cents';
    if v_min is null then raise exception 'work.err.minWageMissing'; end if;
    if new.salary_min_cents < v_min then raise exception 'work.err.belowMinWage' using detail = v_min::text; end if;
  end if;
  if tg_op = 'UPDATE' and new.business_id <> old.business_id then raise exception 'work.err.forbidden'; end if;
  if v_admin then
    if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
      new.published_at := coalesce(new.published_at, now());
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' and new.review_reason is distinct from old.review_reason then raise exception 'work.err.forbidden'; end if;
  if new.status = 'rejected' and (tg_op = 'INSERT' or old.status <> 'rejected') then raise exception 'work.err.forbidden'; end if;
  if tg_op = 'UPDATE' and old.status in ('rejected', 'pending_review') and new.status = 'published' then
    raise exception 'work.err.inReview';
  end if;
  if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published' or new.notes is distinct from old.notes) then
    if not public.can_publish(new.business_id, new.kind) then
      raise exception 'work.err.cannotPublish' using detail = new.kind;
    end if;
    v_banned := public.work_banned_terms(new.notes);
    if cardinality(v_banned) > 0 then
      new.status := 'pending_review';
      new.review_reason := 'banned_terms:' || array_to_string(v_banned, ',');
    elsif tg_op = 'INSERT' or old.status <> 'published' then
      new.published_at := now();
    end if;
  end if;
  return new;
end $$;
create trigger job_offers_guard before insert or update on public.job_offers
  for each row execute function public.job_offers_guard();

-- ---------------------------------------------------------------------------
-- Respostas (interesse do trabalhador ou convite da empresa)
-- ---------------------------------------------------------------------------
create table public.job_responses (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.job_offers (id) on delete cascade,
  worker_user_id uuid not null references public.worker_profiles (user_id) on delete cascade,
  origin text not null check (origin in ('interest', 'invite')),
  status text not null default 'new'
    check (status in ('new', 'contact_requested', 'contact_shared', 'hired', 'not_selected', 'withdrawn')),
  contact_shared_at timestamptz,
  hired_at timestamptz,
  hired_confirmed_by_worker_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (offer_id, worker_user_id)
);
create index job_responses_worker on public.job_responses (worker_user_id, created_at desc);
create trigger job_responses_updated_at before update on public.job_responses
  for each row execute function public.set_updated_at();

-- Dono da oferta (para RLS e funções).
create or replace function public.owns_offer(p_offer_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.job_offers o join public.business_profiles b on b.id = o.business_id
                 where o.id = p_offer_id and b.user_id = auth.uid());
$$;

-- O trabalhador partilha o contacto (só ele o pode fazer). O telemóvel pede-se aqui e fica no perfil da conta.
create or replace function public.work_share_contact(p_response_id uuid, p_phone text default null)
returns void language plpgsql security definer set search_path = public as $$
declare r public.job_responses;
begin
  select * into r from public.job_responses where id = p_response_id for update;
  if r.id is null or r.worker_user_id <> auth.uid() then raise exception 'work.err.forbidden'; end if;
  if r.status in ('withdrawn', 'not_selected') then raise exception 'work.err.responseClosed'; end if;
  if p_phone is not null then
    if length(btrim(p_phone)) not between 6 and 30 then raise exception 'work.err.phone'; end if;
    update public.profiles set phone = btrim(p_phone) where id = auth.uid();
  end if;
  update public.job_responses
     set contact_shared_at = coalesce(contact_shared_at, now()),
         status = case when status in ('new', 'contact_requested') then 'contact_shared' else status end
   where id = p_response_id;
end $$;

-- Contacto do trabalhador para a empresa: só depois de partilhado.
create or replace function public.response_contact(p_response_id uuid)
returns table (name text, phone text, email text)
language plpgsql stable security definer set search_path = public as $$
declare r public.job_responses;
begin
  select * into r from public.job_responses where id = p_response_id;
  if r.id is null or not (public.owns_offer(r.offer_id) or r.worker_user_id = auth.uid()) then
    raise exception 'work.err.forbidden';
  end if;
  if r.contact_shared_at is null then raise exception 'work.err.contactNotShared'; end if;
  return query select w.display_name, p.phone, p.email
    from public.worker_profiles w join public.profiles p on p.id = w.user_id where w.user_id = r.worker_user_id;
end $$;

-- ---------------------------------------------------------------------------
-- Referências (30 dias depois de uma contratação confirmada pelos dois lados)
-- ---------------------------------------------------------------------------
create table public.work_references (
  id uuid primary key default gen_random_uuid(),
  response_id uuid not null references public.job_responses (id) on delete cascade,
  from_user uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  to_user uuid not null references public.profiles (id) on delete cascade,
  would_recommend boolean not null,
  comment text check (comment is null or length(comment) <= 200),
  created_at timestamptz not null default now(),
  unique (response_id, from_user)
);
create index work_references_to on public.work_references (to_user);

create or replace function public.can_write_reference(p_response_id uuid, p_to_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.job_responses r
    join public.job_offers o on o.id = r.offer_id
    join public.business_profiles b on b.id = o.business_id
    where r.id = p_response_id and r.status = 'hired'
      and r.hired_at is not null and r.hired_confirmed_by_worker_at is not null
      and greatest(r.hired_at, r.hired_confirmed_by_worker_at) <= now() - interval '30 days'
      and ((auth.uid() = b.user_id and p_to_user = r.worker_user_id)
        or (auth.uid() = r.worker_user_id and p_to_user = b.user_id)));
$$;

-- ---------------------------------------------------------------------------
-- Denúncias
-- ---------------------------------------------------------------------------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  target_kind text not null check (target_kind in ('offer', 'profile', 'business')),
  target_id uuid not null,
  reason text not null,
  details text check (details is null or length(details) <= 500),
  reporter_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  status text not null default 'open' check (status in ('open', 'upheld', 'dismissed')),
  handled_by uuid references public.profiles (id) on delete set null,
  handled_at timestamptz,
  created_at timestamptz not null default now(),
  unique (target_kind, target_id, reporter_id)
);
create index reports_open on public.reports (status, created_at);
create trigger reports_reason_check before insert or update on public.reports
  for each row execute function public.catalog_check_column('report_reasons', 'reason');

-- ---------------------------------------------------------------------------
-- Funções de procura
-- ---------------------------------------------------------------------------
-- Ofertas publicadas para quem procura trabalho: ofício e zona dele; subempreitada só se tiver perfil por conta
-- própria verificado com IMPIC; empresa com verificação válida. Ordenadas pelo início mais próximo.
create or replace function public.offers_for_me()
returns table (
  id uuid, kind text, trade_keys text[], vacancies integer, concelho_id text, concelho_name text, district_name text,
  start_date date, contract_type text, duration_months integer, schedule text,
  salary_min_cents integer, salary_max_cents integer, price_mode text, price_value_cents integer,
  include_keys text[], requirements jsonb, notes text, published_at timestamptz,
  business_id uuid, business_name text, business_kind text, impic_number text, impic_kind text,
  verified_at timestamptz, my_response_status text)
language sql stable security definer set search_path = public as $$
  with me as (
    select w.user_id, w.whole_district_id,
           exists (select 1 from public.business_profiles b
                   where b.user_id = w.user_id and b.kind = 'self_employed' and b.impic_number is not null
                     and public.business_is_valid(b.id)) as can_subcontract
    from public.worker_profiles w where w.user_id = auth.uid()
  )
  select o.id, o.kind,
         array(select i.key from public.job_offer_trades t join public.catalog_items i on i.id = t.trade_id
               where t.offer_id = o.id order by i.sort_order),
         o.vacancies, o.concelho_id, m.name, d.name, o.start_date, o.contract_type, o.duration_months, o.schedule,
         o.salary_min_cents, o.salary_max_cents, o.price_mode, o.price_value_cents,
         array(select i.key from public.job_offer_includes x join public.catalog_items i on i.id = x.item_id
               where x.offer_id = o.id order by i.sort_order),
         o.requirements, o.notes, o.published_at,
         b.id, b.legal_name, b.kind, b.impic_number, b.impic_kind, b.verified_at,
         (select r.status from public.job_responses r where r.offer_id = o.id and r.worker_user_id = me.user_id)
  from me
  join public.job_offers o on o.status = 'published'
  join public.business_profiles b on b.id = o.business_id
  join public.municipalities m on m.code = o.concelho_id
  join public.districts d on d.code = m.district_code
  where b.user_id <> me.user_id
    and public.business_is_valid(b.id)
    and (o.kind = 'employment' or me.can_subcontract)
    and exists (select 1 from public.job_offer_trades t join public.worker_trades wt on wt.trade_id = t.trade_id
                where t.offer_id = o.id and wt.worker_id = me.user_id)
    and (exists (select 1 from public.worker_areas a where a.worker_id = me.user_id and a.concelho_id = o.concelho_id)
         or me.whole_district_id = m.district_code)
  order by o.start_date, o.published_at desc;
$$;

-- Pessoas para uma oferta: só para a empresa dona, só perfis visíveis, mesmo ofício e zona. NUNCA devolve contactos.
create or replace function public.workers_for_offer(p_offer_id uuid)
returns table (
  worker_id uuid, short_name text, trades jsonb, concelhos text[], whole_district text, available_from date,
  languages text[], driving_licence text, safety_training boolean, positive_references integer, my_response_status text)
language plpgsql stable security definer set search_path = public as $$
declare o public.job_offers;
begin
  select * into o from public.job_offers where id = p_offer_id;
  if o.id is null or not public.owns_offer(p_offer_id) then raise exception 'work.err.forbidden'; end if;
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

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.worker_profiles enable row level security;
alter table public.worker_trades enable row level security;
alter table public.worker_areas enable row level security;
alter table public.worker_photos enable row level security;
alter table public.business_profiles enable row level security;
alter table public.job_offers enable row level security;
alter table public.job_offer_trades enable row level security;
alter table public.job_offer_includes enable row level security;
alter table public.job_responses enable row level security;
alter table public.work_references enable row level security;
alter table public.reports enable row level security;

-- Quem procura trabalho: só os seus dados. O admin lê (denúncias de perfis). As empresas nunca.
create policy "trabalhador gere o seu perfil" on public.worker_profiles for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "admin do Trabalho lê perfis" on public.worker_profiles for select to authenticated
  using (public.is_work_admin());
create policy "trabalhador gere os seus ofícios" on public.worker_trades for all to authenticated
  using (worker_id = auth.uid()) with check (worker_id = auth.uid());
create policy "trabalhador gere as suas zonas" on public.worker_areas for all to authenticated
  using (worker_id = auth.uid()) with check (worker_id = auth.uid());
create policy "trabalhador gere as suas fotos" on public.worker_photos for all to authenticated
  using (worker_id = auth.uid()) with check (worker_id = auth.uid());

-- Perfis profissionais: o dono lê e edita (o trigger protege a verificação); o admin lê e verifica.
-- O público usa a vista business_public.
create policy "dono lê o seu perfil profissional" on public.business_profiles for select to authenticated
  using (user_id = auth.uid() or public.is_work_admin());
create policy "dono cria o seu perfil profissional" on public.business_profiles for insert to authenticated
  with check (user_id = auth.uid());
create policy "dono e admin editam" on public.business_profiles for update to authenticated
  using (user_id = auth.uid() or public.is_work_admin())
  with check (user_id = auth.uid() or public.is_work_admin());

-- Ofertas: publicadas para quem está autenticado; o dono gere as suas; o admin modera.
create policy "autenticados leem ofertas publicadas" on public.job_offers for select to authenticated
  using (status = 'published' or public.owns_offer(id) or public.is_work_admin());
create policy "dono cria ofertas" on public.job_offers for insert to authenticated
  with check (exists (select 1 from public.business_profiles b where b.id = business_id and b.user_id = auth.uid()));
create policy "dono e admin editam ofertas" on public.job_offers for update to authenticated
  using (public.owns_offer(id) or public.is_work_admin())
  with check (public.owns_offer(id) or public.is_work_admin());
create policy "dono apaga rascunhos" on public.job_offers for delete to authenticated
  using (status = 'draft' and public.owns_offer(id));

create policy "ofícios da oferta: quem vê a oferta" on public.job_offer_trades for select to authenticated
  using (exists (select 1 from public.job_offers o where o.id = offer_id));
create policy "ofícios da oferta: dono" on public.job_offer_trades for all to authenticated
  using (public.owns_offer(offer_id)) with check (public.owns_offer(offer_id));
create policy "inclui da oferta: quem vê a oferta" on public.job_offer_includes for select to authenticated
  using (exists (select 1 from public.job_offers o where o.id = offer_id));
create policy "inclui da oferta: dono" on public.job_offer_includes for all to authenticated
  using (public.owns_offer(offer_id)) with check (public.owns_offer(offer_id));

-- Respostas: o trabalhador vê as suas; a empresa as das SUAS ofertas. As alterações passam por funções.
create policy "partes leem respostas" on public.job_responses for select to authenticated
  using (worker_user_id = auth.uid() or public.owns_offer(offer_id) or public.is_work_admin());
revoke insert, update, delete on public.job_responses from anon, authenticated;

-- Referências: quem escreveu e quem recebeu. Só depois da contratação confirmada e de 30 dias.
create policy "partes leem referências" on public.work_references for select to authenticated
  using (from_user = auth.uid() or to_user = auth.uid() or public.is_work_admin());
create policy "partes escrevem referências" on public.work_references for insert to authenticated
  with check (from_user = auth.uid() and public.can_write_reference(response_id, to_user));

-- Denúncias: qualquer autenticado denuncia; lê as suas; o admin trata.
create policy "autenticados denunciam" on public.reports for insert to authenticated
  with check (reporter_id = auth.uid() and status = 'open' and handled_by is null);
create policy "quem denunciou e admin leem" on public.reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_work_admin());
create policy "admin trata denúncias" on public.reports for update to authenticated
  using (public.is_work_admin()) with check (public.is_work_admin());

revoke execute on function public.work_banned_terms(text) from public, anon;
revoke execute on function public.offers_for_me() from public, anon;
revoke execute on function public.workers_for_offer(uuid) from public, anon;
revoke execute on function public.work_share_contact(uuid, text) from public, anon;
revoke execute on function public.response_contact(uuid) from public, anon;
grant execute on function public.offers_for_me(), public.workers_for_offer(uuid), public.can_publish(uuid, text),
  public.business_is_valid(uuid), public.work_share_contact(uuid, text), public.response_contact(uuid),
  public.work_banned_terms(text), public.is_work_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Auditoria: verificação de perfis profissionais e moderação de ofertas e denúncias
-- ---------------------------------------------------------------------------
create or replace function public.audit_work()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'business_profiles' then
    insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
    values (auth.uid(), 'verification:' || new.verification_status, 'business_profiles', new.id,
            jsonb_build_object('status', old.verification_status),
            jsonb_build_object('status', new.verification_status, 'notes', new.verification_notes, 'expires_at', new.expires_at));
  elsif tg_table_name = 'job_offers' then
    insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
    values (auth.uid(), 'offer:' || new.status, 'job_offers', new.id,
            jsonb_build_object('status', old.status), jsonb_build_object('status', new.status, 'reason', new.review_reason));
  else
    insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
    values (auth.uid(), 'report:' || new.status, 'reports', new.id,
            jsonb_build_object('status', old.status), jsonb_build_object('status', new.status));
  end if;
  return new;
end $$;
create trigger business_profiles_audit after update of verification_status on public.business_profiles
  for each row when (old.verification_status is distinct from new.verification_status)
  execute function public.audit_work();
create trigger job_offers_audit after update of status on public.job_offers
  for each row when (old.status is distinct from new.status and (old.status in ('pending_review', 'rejected') or new.status in ('pending_review', 'rejected')))
  execute function public.audit_work();
create trigger reports_audit after update of status on public.reports
  for each row when (old.status is distinct from new.status)
  execute function public.audit_work();

-- ---------------------------------------------------------------------------
-- Listas: registar onde os itens são usados (contagem no backoffice). Colunas uuid contam pelo id do item.
-- ---------------------------------------------------------------------------
create or replace function public.catalog_count_uses(p_list_key text)
returns table (key text, uses bigint) language plpgsql stable security definer set search_path = public as $$
declare v_ref text; v_tab text; v_col text; v_type text; v_sql text := '';
begin
  foreach v_ref in array coalesce((select used_by from public.catalog_lists where catalog_lists.key = p_list_key), '{}') loop
    v_tab := split_part(v_ref, '.', 1);
    v_col := split_part(v_ref, '.', 2);
    select c.data_type into v_type from information_schema.columns c
    where c.table_schema = 'public' and c.table_name = v_tab and c.column_name = v_col;
    if v_type is null then raise exception 'catalog.err.usedBy' using detail = v_ref; end if;
    v_sql := v_sql || case when v_sql = '' then '' else ' union all ' end || case
      when v_type = 'uuid' then format('select i.key::text as k, count(*) as n from public.%I t join public.catalog_items i on i.id = t.%I group by 1', v_tab, v_col)
      when v_type = 'ARRAY' then format('select unnest(%I)::text as k, count(*) as n from public.%I group by 1', v_col, v_tab)
      when v_type = 'jsonb' then format('select jsonb_object_keys(%I) as k, count(*) as n from public.%I where jsonb_typeof(%I) = ''object'' group by 1', v_col, v_tab, v_col)
      else format('select %I::text as k, count(*) as n from public.%I where %I is not null group by 1', v_col, v_tab, v_col)
    end;
  end loop;
  v_sql := v_sql || case when v_sql = '' then '' else ' union all ' end
    || format('select p.key, count(*) from public.catalog_items c join public.catalog_items p on p.id = c.parent_id where p.list_key = %L group by 1', p_list_key)
    || format(' union all select c.extra ->> (f ->> ''key''), count(*) from public.catalog_items c join public.catalog_lists l on l.key = c.list_key'
              || ' cross join lateral jsonb_array_elements(l.extra_fields) f where f ->> ''type'' = ''ref'' and f ->> ''list'' = %L'
              || ' and c.extra ? (f ->> ''key'') group by 1', p_list_key);
  return query execute 'select k::text, sum(n)::bigint from (' || v_sql || ') x(k, n) where k is not null group by 1';
end $$;
revoke execute on function public.catalog_count_uses(text) from public, anon, authenticated;

update public.catalog_lists set used_by = array['worker_trades.trade_id', 'job_offer_trades.trade_id'] where key = 'trades';
update public.catalog_lists set used_by = array['job_offer_includes.item_id'] where key = 'job_includes';
update public.catalog_lists set used_by = array['job_offers.requirements'] where key = 'job_requirements';
update public.catalog_lists set used_by = array['reports.reason'] where key = 'report_reasons';
update public.catalog_lists set used_by = array_append(used_by, 'worker_profiles.languages')
  where key = 'ui_languages' and not ('worker_profiles.languages' = any (used_by));

-- ---------------------------------------------------------------------------
-- Storage (privado): <user_id>/<ficheiro>
--   trabalho-fotos: fotos de trabalhos feitos (até 6), só o próprio.
--   trabalho-docs:  certificado de formação de segurança e apólice de seguro; o próprio e o admin do Trabalho.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('trabalho-fotos', 'trabalho-fotos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic']),
       ('trabalho-docs', 'trabalho-docs', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'])
on conflict (id) do nothing;

create policy "trabalho: o próprio envia" on storage.objects for insert to authenticated
  with check (bucket_id in ('trabalho-fotos', 'trabalho-docs') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "trabalho: o próprio lê; admin lê documentos" on storage.objects for select to authenticated
  using (bucket_id in ('trabalho-fotos', 'trabalho-docs') and ((storage.foldername(name))[1] = auth.uid()::text
         or (bucket_id = 'trabalho-docs' and public.is_work_admin())));
create policy "trabalho: o próprio apaga" on storage.objects for delete to authenticated
  using (bucket_id in ('trabalho-fotos', 'trabalho-docs') and (storage.foldername(name))[1] = auth.uid()::text);
