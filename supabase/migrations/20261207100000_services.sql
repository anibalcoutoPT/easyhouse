-- EasyHouse — Etapa 2: Serviços (cliente e profissional).
-- Protótipo: V.serv_cliente_* e V.serv_profissional_*, catálogos CATS, ROOMS, SERVS, URG.
-- Modelo: docs/03-modelo-dados.md (Serviços). Acessos: docs/02-acessos.md.
--
-- Regras de negócio na base de dados:
--  * As marcações só mudam de estado através de funções (create_booking, booking_transition,
--    mark_booking_paid, report_booking_problem, choose_proposal). Não há UPDATE direto para utilizadores.
--  * O preço é sempre calculado aqui (service_offers, preço/hora), nunca vem do browser.
--  * mark_booking_paid só pode ser chamada pelo servidor (service role), depois do pagamento.
--  * As mensagens de erro são chaves de packages/i18n (services.err.*), para a interface traduzir.

-- ---------------------------------------------------------------------------
-- Catálogos (chaves traduzíveis; textos em packages/i18n)
-- ---------------------------------------------------------------------------
create table public.service_categories (
  key text primary key,            -- i18n: profession.<key>, profession.<key>.desc
  sort smallint not null
);

create table public.rooms (
  key text primary key,            -- i18n: room.<key> (igual aos ids do RoomsSvg)
  sort smallint not null
);

create table public.room_problems (
  key text primary key,            -- i18n: problem.<key>  (ex.: kitchen.dripping_tap)
  room_key text not null references public.rooms (key),
  category_key text not null references public.service_categories (key),
  sort smallint not null
);

create table public.service_catalog (
  key text primary key,            -- i18n: serv.<key>  (ex.: plumber.fix_leak)
  category_key text not null references public.service_categories (key),
  ref_price_cents integer not null check (ref_price_cents > 0),
  sort smallint not null
);

create table public.urgency_types (
  key text primary key,            -- i18n: urg.<key>, urg.<key>.tip1..3
  category_key text not null references public.service_categories (key),
  sort smallint not null
);

insert into public.service_categories (key, sort) values
  ('plumber', 1), ('electrician', 2), ('carpenter', 3), ('painter', 4), ('mason', 5), ('locksmith', 6),
  ('hvac', 7), ('glazier', 8), ('drains', 9), ('cleaning', 10), ('gardening', 11), ('handyman', 12);

insert into public.rooms (key, sort) values
  ('roof', 1), ('bedroom', 2), ('bathroom', 3), ('living', 4), ('entrance', 5), ('kitchen', 6), ('garden', 7);

insert into public.room_problems (key, room_key, category_key, sort) values
  ('roof.gutters_clogged',            'roof',     'handyman',    1),
  ('roof.roof_leak',                  'roof',     'mason',       2),
  ('roof.clean_solar_panels',         'roof',     'cleaning',    3),
  ('bedroom.assemble_wardrobe',       'bedroom',  'carpenter',   1),
  ('bedroom.door_wont_close',         'bedroom',  'carpenter',   2),
  ('bedroom.lamp_not_working',        'bedroom',  'electrician', 3),
  ('bathroom.cistern_running',        'bathroom', 'plumber',     1),
  ('bathroom.drain_clogged',          'bathroom', 'drains',      2),
  ('bathroom.loose_tiles',            'bathroom', 'mason',       3),
  ('bathroom.ceiling_damp',           'bathroom', 'painter',     4),
  ('living.blind_broken',             'living',   'glazier',     1),
  ('living.assemble_furniture',       'living',   'handyman',    2),
  ('living.paint_walls',              'living',   'painter',     3),
  ('living.ac_not_cooling',           'living',   'hvac',        4),
  ('entrance.door_locked',            'entrance', 'locksmith',   1),
  ('entrance.change_lock',            'entrance', 'locksmith',   2),
  ('entrance.doorbell_broken',        'entrance', 'electrician', 3),
  ('kitchen.dripping_tap',            'kitchen',  'plumber',     1),
  ('kitchen.water_heater_wont_light', 'kitchen',  'plumber',     2),
  ('kitchen.socket_no_power',         'kitchen',  'electrician', 3),
  ('kitchen.sink_clogged',            'kitchen',  'drains',      4),
  ('garden.mow_lawn',                 'garden',   'gardening',   1),
  ('garden.gate_broken',              'garden',   'locksmith',   2),
  ('garden.install_irrigation',       'garden',   'gardening',   3);

insert into public.service_catalog (key, category_key, ref_price_cents, sort) values
  ('plumber.fix_leak', 'plumber', 4500, 1), ('plumber.replace_cistern', 'plumber', 8500, 2), ('plumber.install_water_heater', 'plumber', 12000, 3),
  ('electrician.diagnose_fault', 'electrician', 4000, 1), ('electrician.install_socket', 'electrician', 3500, 2), ('electrician.replace_panel', 'electrician', 38000, 3),
  ('carpenter.adjust_door', 'carpenter', 4000, 1), ('carpenter.built_in_wardrobe', 'carpenter', 25000, 2), ('carpenter.repair_floor_m2', 'carpenter', 3500, 3),
  ('painter.paint_room', 'painter', 22000, 1), ('painter.paint_ceiling', 'painter', 9000, 2), ('painter.treat_damp', 'painter', 18000, 3),
  ('mason.repair_plaster', 'mason', 9000, 1), ('mason.lay_tiles_m2', 'mason', 3200, 2), ('mason.bathroom_remodel', 'mason', 380000, 3),
  ('locksmith.open_door', 'locksmith', 6500, 1), ('locksmith.change_lock', 'locksmith', 9000, 2), ('locksmith.repair_gate', 'locksmith', 11000, 3),
  ('hvac.boiler_service', 'hvac', 7500, 1), ('hvac.ac_cleaning', 'hvac', 6000, 2), ('hvac.heat_pump_service', 'hvac', 9000, 3),
  ('glazier.replace_glass', 'glazier', 7000, 1), ('glazier.repair_blind', 'glazier', 5500, 2), ('glazier.motorise_blind', 'glazier', 19000, 3),
  ('drains.unclog_sink', 'drains', 6000, 1), ('drains.unclog_stack', 'drains', 14000, 2), ('drains.camera_inspection', 'drains', 12000, 3),
  ('cleaning.house_cleaning', 'cleaning', 5600, 1), ('cleaning.post_works_cleaning', 'cleaning', 18000, 2), ('cleaning.window_cleaning', 'cleaning', 4500, 3),
  ('gardening.mow_lawn', 'gardening', 4500, 1), ('gardening.prune_trees', 'gardening', 9000, 2), ('gardening.install_irrigation', 'gardening', 32000, 3),
  ('handyman.assemble_furniture', 'handyman', 3500, 1), ('handyman.hang_pictures', 'handyman', 3000, 2), ('handyman.clean_gutters', 'handyman', 7000, 3);

insert into public.urgency_types (key, category_key, sort) values
  ('water_leak', 'plumber', 1), ('no_power', 'electrician', 2), ('blocked_pipe', 'drains', 3),
  ('locked_out', 'locksmith', 4), ('broken_glass', 'glazier', 5);

-- ---------------------------------------------------------------------------
-- Profissionais
-- ---------------------------------------------------------------------------
create table public.professionals (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category_key text not null references public.service_categories (key),
  municipality text not null,
  district text not null,
  hourly_rate_cents integer not null check (hourly_rate_cents >= 0),
  callout_cents integer not null default 0 check (callout_cents >= 0),
  response_minutes integer check (response_minutes > 0),
  accepts_emergencies boolean not null default false,
  price_factor numeric(3, 2) not null default 1 check (price_factor between 0.5 and 1.5),
  rating numeric(2, 1) not null default 0 check (rating between 0 and 5),
  jobs_count integer not null default 0,
  status text not null default 'pending' check (status in ('pending', 'active', 'suspended')),
  stripe_account_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index professionals_category on public.professionals (category_key, status);
create trigger professionals_updated_at before update on public.professionals
  for each row execute function public.set_updated_at();

create table public.professional_members (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals (id) on delete cascade,
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index professional_members_pro on public.professional_members (professional_id);

create table public.professional_documents (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals (id) on delete cascade,
  type text not null check (type in ('id_document', 'liability_insurance', 'tax_activity', 'certification', 'other')),
  valid_until date,
  file_key text,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger professional_documents_updated_at before update on public.professional_documents
  for each row execute function public.set_updated_at();

create table public.service_offers (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals (id) on delete cascade,
  service_key text not null references public.service_catalog (key),
  price_cents integer not null check (price_cents > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (professional_id, service_key)
);
create trigger service_offers_updated_at before update on public.service_offers
  for each row execute function public.set_updated_at();

create table public.availability_slots (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals (id) on delete cascade,
  starts_at timestamptz not null,
  is_booked boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (professional_id, starts_at)
);
create index availability_slots_free on public.availability_slots (professional_id, starts_at) where not is_booked;
create trigger availability_slots_updated_at before update on public.availability_slots
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Pedidos de orçamento e propostas
-- ---------------------------------------------------------------------------
create table public.service_quote_requests (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  category_key text not null references public.service_categories (key),
  description text not null default '',
  status text not null default 'open' check (status in ('open', 'awarded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index service_quote_requests_client on public.service_quote_requests (client_id);
create trigger service_quote_requests_updated_at before update on public.service_quote_requests
  for each row execute function public.set_updated_at();

create table public.service_quote_request_targets (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_quote_requests (id) on delete cascade,
  professional_id uuid not null references public.professionals (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (request_id, professional_id)
);
create index service_quote_request_targets_pro on public.service_quote_request_targets (professional_id);

create table public.service_proposals (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_quote_requests (id) on delete cascade,
  professional_id uuid not null references public.professionals (id) on delete cascade,
  amount_cents integer not null check (amount_cents > 0),
  duration text not null default '',
  includes text not null default '',
  chosen boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (request_id, professional_id)
);
create trigger service_proposals_updated_at before update on public.service_proposals
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Marcações
--   kind: service (preço fechado) | visit (visita e diagnóstico, 1 h) | urgent (Chamar agora) | quote (proposta escolhida)
--   status: requested → confirmed → on_the_way → done → paid → reviewed   (+ cancelled, disputed)
-- ---------------------------------------------------------------------------
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id) on delete cascade,
  client_name text not null default '',
  professional_id uuid not null references public.professionals (id),
  kind text not null check (kind in ('service', 'visit', 'urgent', 'quote')),
  service_key text references public.service_catalog (key),
  urgency_key text references public.urgency_types (key),
  proposal_id uuid references public.service_proposals (id),
  title text,                       -- só para kind = quote (texto do cliente)
  schedule_note text,               -- prazo combinado (kind = quote)
  slot_id uuid references public.availability_slots (id),
  slot_starts_at timestamptz,
  description text not null default '',
  photos text[] not null default '{}',
  price_cents integer not null check (price_cents >= 0),
  callout_cents integer not null default 0 check (callout_cents >= 0),
  service_fee_cents integer not null default 0 check (service_fee_cents >= 0),
  commission_cents integer,
  payout_cents integer,
  status text not null default 'requested' check (status in
    ('requested', 'confirmed', 'on_the_way', 'done', 'paid', 'reviewed', 'cancelled', 'disputed')),
  cancelled_by text check (cancelled_by in ('client', 'professional')),
  payment_mode text check (payment_mode in ('simulated', 'stripe')),
  payment_intent_id text,
  paid_at timestamptz,
  guarantee_until timestamptz,
  status_changed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bookings_kind_fields check (
    (kind = 'service' and service_key is not null) or
    (kind = 'urgent' and urgency_key is not null) or
    (kind = 'quote' and title is not null) or
    kind = 'visit'
  )
);
create index bookings_client on public.bookings (client_id, created_at desc);
create index bookings_professional on public.bookings (professional_id, status);
create trigger bookings_updated_at before update on public.bookings
  for each row execute function public.set_updated_at();

create table public.service_reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid unique references public.bookings (id) on delete cascade, -- nulo nas avaliações importadas (seed)
  client_id uuid references public.profiles (id) on delete set null,
  professional_id uuid not null references public.professionals (id) on delete cascade,
  author_label text,                -- "Ana C."; nulo = "Cliente verificado"
  punctuality smallint not null check (punctuality between 1 and 5),
  quality smallint not null check (quality between 1 and 5),
  fair_price smallint not null check (fair_price between 1 and 5),
  cleanliness smallint not null check (cleanliness between 1 and 5),
  body text not null default '',
  reply text,
  status text not null default 'published' check (status in ('published', 'hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index service_reviews_pro on public.service_reviews (professional_id, created_at desc);
create trigger service_reviews_updated_at before update on public.service_reviews
  for each row execute function public.set_updated_at();

create table public.complaints (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  client_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('guarantee', 'contact')),
  body text not null check (length(trim(body)) > 0),
  resolution text,
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index complaints_status on public.complaints (status);
create trigger complaints_updated_at before update on public.complaints
  for each row execute function public.set_updated_at();

create table public.maintenance_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title_key text not null,          -- i18n: maint.<title_key>
  category_key text not null references public.service_categories (key),
  due_month date not null,
  status text not null default 'reminder' check (status in ('reminder', 'to_schedule', 'booked', 'done')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index maintenance_items_user on public.maintenance_items (user_id, due_month);
create trigger maintenance_items_updated_at before update on public.maintenance_items
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Funções de acesso (security definer: evitam recursão entre políticas)
-- ---------------------------------------------------------------------------
create or replace function public.is_professional_member(p_professional_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role('services', array['professional']) and exists (
    select 1 from public.professional_members
    where professional_id = p_professional_id and user_id = auth.uid()
  );
$$;

create or replace function public.owns_quote_request(p_request_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.service_quote_requests where id = p_request_id and client_id = auth.uid());
$$;

create or replace function public.is_quote_target(p_request_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.service_quote_request_targets t
    where t.request_id = p_request_id and public.is_professional_member(t.professional_id)
  );
$$;

create or replace function public.services_fee_pct(p_key text)
returns numeric language sql stable security definer set search_path = public as $$
  select coalesce((select (value ->> p_key)::numeric from public.settings where key = 'fees'),
                  case p_key when 'servicesClientFeePct' then 3 when 'servicesCommissionPct' then 12 end);
$$;

-- ---------------------------------------------------------------------------
-- Auditoria (quem fez: o utilizador, ou o servidor em nome de app.actor_id)
-- ---------------------------------------------------------------------------
create or replace function public.current_actor()
returns uuid language sql stable as $$
  select coalesce(auth.uid(), nullif(current_setting('app.actor_id', true), '')::uuid);
$$;

create or replace function public.audit_services()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
  values (
    public.current_actor(),
    case when tg_op = 'INSERT' then 'insert'
         when tg_table_name = 'bookings' then 'status:' || new.status
         else lower(tg_op) end,
    tg_table_name,
    new.id,
    case when tg_op = 'UPDATE' then to_jsonb(old) end,
    to_jsonb(new)
  );
  return new;
end $$;

create trigger bookings_audit_insert after insert on public.bookings
  for each row execute function public.audit_services();
create trigger bookings_audit_status after update on public.bookings
  for each row when (old.status is distinct from new.status) execute function public.audit_services();
create trigger complaints_audit after insert or update on public.complaints
  for each row execute function public.audit_services();
create trigger service_reviews_audit after update on public.service_reviews
  for each row when (old.status is distinct from new.status) execute function public.audit_services();
create trigger professionals_audit after update on public.professionals
  for each row when (old.status is distinct from new.status) execute function public.audit_services();

-- ---------------------------------------------------------------------------
-- Guardas de colunas
-- ---------------------------------------------------------------------------
-- O profissional só altera preços, deslocação, urgências e ajuste de preços (V.serv_profissional_perfilp).
create or replace function public.professionals_guard()
returns trigger language plpgsql as $$
begin
  if auth.uid() is null or public.has_role('services', array['admin'])
     or current_setting('app.internal', true) = 'on' then
    return new;
  end if;
  if new.name is distinct from old.name or new.category_key is distinct from old.category_key
     or new.status is distinct from old.status or new.rating is distinct from old.rating
     or new.jobs_count is distinct from old.jobs_count or new.stripe_account_id is distinct from old.stripe_account_id
     or new.district is distinct from old.district or new.municipality is distinct from old.municipality
     or new.response_minutes is distinct from old.response_minutes then
    raise exception 'services.err.forbiddenField';
  end if;
  return new;
end $$;
create trigger professionals_guard before update on public.professionals
  for each row execute function public.professionals_guard();

-- Avaliações: o profissional só responde; a administração modera (status).
create or replace function public.service_reviews_guard()
returns trigger language plpgsql as $$
begin
  if auth.uid() is null or public.has_role('services', array['admin']) then
    return new;
  end if;
  if (to_jsonb(new) - 'reply' - 'updated_at') is distinct from (to_jsonb(old) - 'reply' - 'updated_at') then
    raise exception 'services.err.forbiddenField';
  end if;
  return new;
end $$;
create trigger service_reviews_guard before update on public.service_reviews
  for each row execute function public.service_reviews_guard();

-- Manutenção: o cliente só passa um lembrete de "por marcar" a "marcado".
create or replace function public.maintenance_items_guard()
returns trigger language plpgsql as $$
begin
  if auth.uid() is null then return new; end if;
  if (to_jsonb(new) - 'status' - 'updated_at') is distinct from (to_jsonb(old) - 'status' - 'updated_at')
     or not (old.status = 'to_schedule' and new.status = 'booked') then
    raise exception 'services.err.forbiddenField';
  end if;
  return new;
end $$;
create trigger maintenance_items_guard before update on public.maintenance_items
  for each row execute function public.maintenance_items_guard();

-- Nome do cliente guardado na marcação (o profissional não lê perfis de clientes).
create or replace function public.bookings_fill_client_name()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.client_name, '') = '' then
    select name into new.client_name from public.profiles where id = new.client_id;
    new.client_name := coalesce(new.client_name, '');
  end if;
  return new;
end $$;
create trigger bookings_fill_client_name before insert on public.bookings
  for each row execute function public.bookings_fill_client_name();

-- ---------------------------------------------------------------------------
-- Marcações: criar e mudar de estado
-- ---------------------------------------------------------------------------
-- Profissionais de exemplo sem conta (seed) confirmam sozinhos, como no protótipo
-- ("Marcação confirmada pelo profissional"); quem tem conta (Miguel) aceita em Pedidos novos.
create or replace function public.professional_auto_confirms(p_professional_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.professional_members where professional_id = p_professional_id);
$$;

create or replace function public.create_booking(
  p_professional_id uuid,
  p_kind text,
  p_service_key text default null,
  p_slot_id uuid default null,
  p_description text default '',
  p_urgency_key text default null,
  p_photos text[] default '{}'
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_pro public.professionals;
  v_slot public.availability_slots;
  v_price integer;
  v_when timestamptz;
  v_id uuid;
  v_photo text;
begin
  if not public.has_role('services', array['client']) then
    raise exception 'services.err.notClient' using errcode = '42501';
  end if;

  select * into v_pro from public.professionals where id = p_professional_id and status = 'active';
  if not found then
    raise exception 'services.err.proUnavailable';
  end if;

  if p_kind = 'service' then
    -- preço fechado × ajuste do profissional (10% abaixo / referência / 10% acima), em euros inteiros
    select (round(price_cents * v_pro.price_factor / 100) * 100)::integer into v_price from public.service_offers
    where professional_id = p_professional_id and service_key = p_service_key;
    if not found then raise exception 'services.err.serviceUnavailable'; end if;
  elsif p_kind = 'visit' then
    v_price := v_pro.hourly_rate_cents;
  elsif p_kind = 'urgent' then
    if not v_pro.accepts_emergencies then raise exception 'services.err.proUnavailable'; end if;
    if not exists (select 1 from public.urgency_types where key = p_urgency_key) then
      raise exception 'services.err.invalid';
    end if;
    v_price := v_pro.hourly_rate_cents;
  else
    raise exception 'services.err.invalid';
  end if;

  foreach v_photo in array coalesce(p_photos, '{}') loop
    if v_photo not like auth.uid()::text || '/%' then raise exception 'services.err.invalid'; end if;
  end loop;

  if p_kind in ('service', 'visit') then
    if length(trim(coalesce(p_description, ''))) < 8 then
      raise exception 'services.err.describe';
    end if;
    select * into v_slot from public.availability_slots
    where id = p_slot_id and professional_id = p_professional_id
    for update;
    if not found or v_slot.is_booked or v_slot.starts_at <= now() then
      raise exception 'services.err.slotTaken';
    end if;
    update public.availability_slots set is_booked = true where id = v_slot.id;
    v_when := v_slot.starts_at;
  else
    v_when := now() + make_interval(mins => coalesce(v_pro.response_minutes, 30) + 25);
  end if;

  insert into public.bookings (
    client_id, professional_id, kind, service_key, urgency_key, slot_id, slot_starts_at,
    description, photos, price_cents, callout_cents, service_fee_cents, status
  ) values (
    auth.uid(), v_pro.id, p_kind,
    case when p_kind = 'service' then p_service_key end,
    case when p_kind = 'urgent' then p_urgency_key end,
    v_slot.id, v_when, trim(coalesce(p_description, '')), coalesce(p_photos, '{}'),
    v_price, v_pro.callout_cents,
    round((v_price + v_pro.callout_cents) * public.services_fee_pct('servicesClientFeePct') / 100)::integer,
    case when public.professional_auto_confirms(v_pro.id) then 'confirmed' else 'requested' end
  ) returning id into v_id;

  return v_id;
end $$;

-- Transições feitas pelos utilizadores:
--   profissional: requested → confirmed | cancelled (recusar); confirmed → on_the_way; on_the_way → done
--   cliente:      requested | confirmed → cancelled (sem custo)
create or replace function public.booking_transition(p_booking_id uuid, p_to text)
returns void language plpgsql security definer set search_path = public as $$
declare
  b public.bookings;
  v_pro boolean;
  v_cli boolean;
begin
  select * into b from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'services.err.notFound'; end if;

  v_pro := public.is_professional_member(b.professional_id);
  v_cli := b.client_id = auth.uid() and public.has_role('services', array['client']);
  if not (v_pro or v_cli) then raise exception 'services.err.notFound'; end if;

  if not (
    (v_pro and ((b.status = 'requested' and p_to in ('confirmed', 'cancelled'))
             or (b.status = 'confirmed' and p_to = 'on_the_way')
             or (b.status = 'on_the_way' and p_to = 'done')))
    or (v_cli and b.status in ('requested', 'confirmed') and p_to = 'cancelled')
  ) then
    raise exception 'services.err.transition';
  end if;

  update public.bookings
  set status = p_to,
      status_changed_at = now(),
      cancelled_by = case when p_to = 'cancelled' then (case when v_cli then 'client' else 'professional' end) end
  where id = b.id;

  if p_to = 'cancelled' and b.slot_id is not null then
    update public.availability_slots set is_booked = false where id = b.slot_id;
  end if;
end $$;

-- Pagamento confirmado (simulado ou Stripe). SÓ o servidor (service role) chama isto, depois de
-- verificar que quem pede é o cliente da marcação. Valores calculados com splitServicePayment.
create or replace function public.mark_booking_paid(
  p_booking_id uuid,
  p_actor_id uuid,
  p_mode text,
  p_service_fee_cents integer,
  p_commission_cents integer,
  p_payout_cents integer,
  p_payment_intent_id text default null
) returns void language plpgsql security definer set search_path = public as $$
declare
  b public.bookings;
  v_days integer;
begin
  select * into b from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'services.err.notFound'; end if;
  if b.client_id is distinct from p_actor_id then raise exception 'services.err.notFound'; end if;
  if b.status <> 'done' then raise exception 'services.err.transition'; end if;
  if p_mode not in ('simulated', 'stripe') then raise exception 'services.err.invalid'; end if;

  select coalesce((select value::text::integer from public.settings where key = 'services_guarantee_days'), 30) into v_days;
  perform set_config('app.actor_id', p_actor_id::text, true);

  update public.bookings
  set status = 'paid',
      status_changed_at = now(),
      payment_mode = p_mode,
      payment_intent_id = coalesce(p_payment_intent_id, payment_intent_id),
      service_fee_cents = p_service_fee_cents,
      commission_cents = p_commission_cents,
      payout_cents = p_payout_cents,
      paid_at = now(),
      guarantee_until = now() + make_interval(days => v_days)
  where id = b.id;
end $$;

revoke execute on function public.mark_booking_paid(uuid, uuid, text, integer, integer, integer, text) from public, anon, authenticated;
grant execute on function public.mark_booking_paid(uuid, uuid, text, integer, integer, integer, text) to service_role;

-- "Algo correu mal" (trabalho feito, antes de pagar) → reclamação de contacto e marcação em disputa.
-- "Usar a garantia" (pago, dentro dos 30 dias) → reclamação de garantia.
create or replace function public.report_booking_problem(p_booking_id uuid, p_type text, p_body text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  b public.bookings;
  v_id uuid;
begin
  select * into b from public.bookings where id = p_booking_id for update;
  if not found or b.client_id <> auth.uid() or not public.has_role('services', array['client']) then
    raise exception 'services.err.notFound';
  end if;
  if length(trim(coalesce(p_body, ''))) < 5 then raise exception 'services.err.describe'; end if;

  if p_type = 'contact' and b.status = 'done' then
    update public.bookings set status = 'disputed', status_changed_at = now() where id = b.id;
  elsif p_type = 'guarantee' and b.status in ('paid', 'reviewed') and now() <= b.guarantee_until then
    null;
  else
    raise exception 'services.err.transition';
  end if;

  insert into public.complaints (booking_id, client_id, type, body)
  values (b.id, b.client_id, p_type, trim(p_body)) returning id into v_id;
  return v_id;
end $$;

-- ---------------------------------------------------------------------------
-- Avaliações: o cliente avalia uma marcação paga → passa a "reviewed" e a média do profissional muda
-- ---------------------------------------------------------------------------
create or replace function public.service_reviews_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_name text;
begin
  if auth.uid() is null then return new; end if;  -- seed / servidor
  select b.professional_id into new.professional_id from public.bookings b where b.id = new.booking_id;
  select name into v_name from public.profiles where id = auth.uid();
  new.author_label := nullif(trim(split_part(v_name, ' ', 1) || ' ' ||
                       coalesce(left(nullif(split_part(v_name, ' ', 2), ''), 1) || '.', '')), '');
  new.status := 'published';
  new.reply := null;
  return new;
end $$;
create trigger service_reviews_before_insert before insert on public.service_reviews
  for each row execute function public.service_reviews_before_insert();

create or replace function public.service_reviews_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  m numeric := (new.punctuality + new.quality + new.fair_price + new.cleanliness) / 4.0;
begin
  if new.booking_id is not null then
    update public.bookings set status = 'reviewed', status_changed_at = now()
    where id = new.booking_id and status = 'paid';
  end if;
  -- marca interna: o guarda de professionals deixa passar a média calculada aqui
  perform set_config('app.internal', 'on', true);
  update public.professionals
  set rating = round((rating * jobs_count + m) / (jobs_count + 1), 1),
      jobs_count = jobs_count + 1
  where id = new.professional_id;
  perform set_config('app.internal', '', true);
  return new;
end $$;
create trigger service_reviews_after_insert after insert on public.service_reviews
  for each row when (new.booking_id is not null) execute function public.service_reviews_after_insert();

-- ---------------------------------------------------------------------------
-- Pedidos de orçamento
-- ---------------------------------------------------------------------------
-- Envia aos 3 profissionais ativos mais bem avaliados da profissão (como o protótipo).
create or replace function public.create_quote_request(p_title text, p_category_key text, p_description text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_sent integer;
begin
  if not public.has_role('services', array['client']) then
    raise exception 'services.err.notClient' using errcode = '42501';
  end if;
  if length(trim(coalesce(p_title, ''))) = 0 then raise exception 'services.err.quoteTitle'; end if;
  if not exists (select 1 from public.service_categories where key = p_category_key) then
    raise exception 'services.err.invalid';
  end if;

  insert into public.service_quote_requests (client_id, title, category_key, description)
  values (auth.uid(), trim(p_title), p_category_key, trim(coalesce(p_description, '')))
  returning id into v_id;

  insert into public.service_quote_request_targets (request_id, professional_id)
  select v_id, p.id from public.professionals p
  where p.category_key = p_category_key and p.status = 'active'
  order by p.rating desc, p.jobs_count desc
  limit 3;
  get diagnostics v_sent = row_count;

  return jsonb_build_object('id', v_id, 'sent', v_sent);
end $$;

-- Escolher uma proposta: pedido adjudicado e nova marcação com o valor da proposta.
create or replace function public.choose_proposal(p_proposal_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  x public.service_proposals;
  r public.service_quote_requests;
  v_id uuid;
begin
  select * into x from public.service_proposals where id = p_proposal_id;
  if not found then raise exception 'services.err.notFound'; end if;
  select * into r from public.service_quote_requests where id = x.request_id for update;
  if r.client_id <> auth.uid() or not public.has_role('services', array['client']) then
    raise exception 'services.err.notFound';
  end if;
  if r.status <> 'open' then raise exception 'services.err.transition'; end if;

  update public.service_quote_requests set status = 'awarded' where id = r.id;
  update public.service_proposals set chosen = true where id = x.id;

  insert into public.bookings (
    client_id, professional_id, kind, proposal_id, title, schedule_note, description,
    price_cents, callout_cents, service_fee_cents, status
  ) values (
    r.client_id, x.professional_id, 'quote', x.id, r.title, x.duration, x.includes,
    x.amount_cents, 0,
    round(x.amount_cents * public.services_fee_pct('servicesClientFeePct') / 100)::integer,
    case when public.professional_auto_confirms(x.professional_id) then 'confirmed' else 'requested' end
  ) returning id into v_id;
  return v_id;
end $$;

-- Só utilizadores autenticados chamam as funções de Serviços.
revoke execute on function public.create_booking(uuid, text, text, uuid, text, text, text[]) from public, anon;
revoke execute on function public.booking_transition(uuid, text) from public, anon;
revoke execute on function public.report_booking_problem(uuid, text, text) from public, anon;
revoke execute on function public.create_quote_request(text, text, text) from public, anon;
revoke execute on function public.choose_proposal(uuid) from public, anon;
grant execute on function public.create_booking(uuid, text, text, uuid, text, text, text[]) to authenticated;
grant execute on function public.booking_transition(uuid, text) to authenticated;
grant execute on function public.report_booking_problem(uuid, text, text) to authenticated;
grant execute on function public.create_quote_request(text, text, text) to authenticated;
grant execute on function public.choose_proposal(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.service_categories enable row level security;
alter table public.rooms enable row level security;
alter table public.room_problems enable row level security;
alter table public.service_catalog enable row level security;
alter table public.urgency_types enable row level security;
alter table public.professionals enable row level security;
alter table public.professional_members enable row level security;
alter table public.professional_documents enable row level security;
alter table public.service_offers enable row level security;
alter table public.availability_slots enable row level security;
alter table public.service_quote_requests enable row level security;
alter table public.service_quote_request_targets enable row level security;
alter table public.service_proposals enable row level security;
alter table public.bookings enable row level security;
alter table public.service_reviews enable row level security;
alter table public.complaints enable row level security;
alter table public.maintenance_items enable row level security;

-- Catálogos: leitura para autenticados; escrita só pelo servidor/migrações.
create policy "autenticados leem profissões" on public.service_categories for select to authenticated using (true);
create policy "autenticados leem divisões" on public.rooms for select to authenticated using (true);
create policy "autenticados leem problemas" on public.room_problems for select to authenticated using (true);
create policy "autenticados leem serviços" on public.service_catalog for select to authenticated using (true);
create policy "autenticados leem urgências" on public.urgency_types for select to authenticated using (true);

-- professionals: cliente lê os ativos; o profissional lê e edita o seu; admin de Serviços tudo; Direção lê.
create policy "ler profissionais" on public.professionals for select to authenticated using (
  (status = 'active' and public.has_role('services', array['client']))
  or public.is_professional_member(id)
  or public.is_area_admin('services')
  or exists (select 1 from public.bookings b where b.professional_id = professionals.id and b.client_id = auth.uid())
);
create policy "profissional edita o seu perfil" on public.professionals for update to authenticated
  using (public.is_professional_member(id)) with check (public.is_professional_member(id));
create policy "admin de Serviços gere profissionais" on public.professionals for all to authenticated
  using (public.has_role('services', array['admin'])) with check (public.has_role('services', array['admin']));

create policy "ver a própria ligação ou ser admin" on public.professional_members for select to authenticated
  using (user_id = auth.uid() or public.is_area_admin('services'));
create policy "admin de Serviços gere ligações" on public.professional_members for all to authenticated
  using (public.has_role('services', array['admin'])) with check (public.has_role('services', array['admin']));

create policy "ver documentos do profissional" on public.professional_documents for select to authenticated
  using (public.is_professional_member(professional_id) or public.is_area_admin('services'));
create policy "profissional envia documentos" on public.professional_documents for insert to authenticated
  with check (public.is_professional_member(professional_id) and verification_status = 'pending');
create policy "admin de Serviços verifica documentos" on public.professional_documents for update to authenticated
  using (public.has_role('services', array['admin'])) with check (public.has_role('services', array['admin']));

-- service_offers e availability_slots: visíveis com o profissional; o próprio gere os seus.
create policy "ler preços fechados" on public.service_offers for select to authenticated
  using (exists (select 1 from public.professionals p where p.id = professional_id));
create policy "profissional gere os seus preços" on public.service_offers for all to authenticated
  using (public.is_professional_member(professional_id) or public.has_role('services', array['admin']))
  with check (public.is_professional_member(professional_id) or public.has_role('services', array['admin']));

create policy "ler vagas" on public.availability_slots for select to authenticated
  using (exists (select 1 from public.professionals p where p.id = professional_id));
create policy "profissional cria vagas" on public.availability_slots for insert to authenticated
  with check ((public.is_professional_member(professional_id) or public.has_role('services', array['admin'])) and not is_booked);
create policy "profissional remove vagas livres" on public.availability_slots for delete to authenticated
  using ((public.is_professional_member(professional_id) or public.has_role('services', array['admin'])) and not is_booked);

-- bookings: cliente as suas; profissional as suas; admin de Serviços e Direção leem; só funções escrevem.
create policy "ler marcações" on public.bookings for select to authenticated using (
  client_id = auth.uid()
  or public.is_professional_member(professional_id)
  or public.is_area_admin('services')
);
create policy "admin de Serviços altera marcações" on public.bookings for update to authenticated
  using (public.has_role('services', array['admin'])) with check (public.has_role('services', array['admin']));

-- service_reviews
create policy "ler avaliações" on public.service_reviews for select to authenticated using (
  (status = 'published' and exists (select 1 from public.professionals p where p.id = professional_id))
  or client_id = auth.uid()
  or public.is_professional_member(professional_id)
  or public.is_area_admin('services')
);
create policy "cliente avalia a sua marcação paga" on public.service_reviews for insert to authenticated with check (
  client_id = auth.uid()
  and public.has_role('services', array['client'])
  and exists (select 1 from public.bookings b
              where b.id = booking_id and b.client_id = auth.uid() and b.status = 'paid')
);
create policy "profissional responde" on public.service_reviews for update to authenticated
  using (public.is_professional_member(professional_id)) with check (public.is_professional_member(professional_id));
create policy "admin de Serviços modera" on public.service_reviews for update to authenticated
  using (public.has_role('services', array['admin'])) with check (public.has_role('services', array['admin']));

-- Pedidos de orçamento e propostas
create policy "ler pedidos de orçamento" on public.service_quote_requests for select to authenticated using (
  client_id = auth.uid() or public.is_quote_target(id) or public.is_area_admin('services')
);
create policy "ler destinatários" on public.service_quote_request_targets for select to authenticated using (
  public.owns_quote_request(request_id) or public.is_professional_member(professional_id) or public.is_area_admin('services')
);
create policy "ler propostas" on public.service_proposals for select to authenticated using (
  public.owns_quote_request(request_id) or public.is_professional_member(professional_id) or public.is_area_admin('services')
);
create policy "profissional envia proposta a pedido dirigido a si" on public.service_proposals for insert to authenticated
  with check (
    public.is_professional_member(professional_id)
    and not chosen
    and exists (select 1 from public.service_quote_request_targets t
                join public.service_quote_requests r on r.id = t.request_id
                where t.request_id = service_proposals.request_id
                  and t.professional_id = service_proposals.professional_id
                  and r.status = 'open')
  );

-- Reclamações: o cliente vê as suas; admin de Serviços gere; Direção lê. Criadas por report_booking_problem.
create policy "ler reclamações" on public.complaints for select to authenticated
  using (client_id = auth.uid() or public.is_area_admin('services'));
create policy "admin de Serviços gere reclamações" on public.complaints for update to authenticated
  using (public.has_role('services', array['admin'])) with check (public.has_role('services', array['admin']));

-- Manutenção da casa
create policy "ler a própria manutenção" on public.maintenance_items for select to authenticated
  using (user_id = auth.uid() or public.is_area_admin('services'));
create policy "marcar a própria manutenção" on public.maintenance_items for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Tempo real (cliente e profissional veem as mudanças de estado; o RLS também se aplica aqui)
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.bookings, public.service_proposals, public.service_quote_requests;

-- ---------------------------------------------------------------------------
-- Storage: fotos das marcações (privado). Caminho: <user_id>/<ficheiro>
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-servicos', 'fotos-servicos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

create policy "fotos-servicos: o cliente envia para a sua pasta" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'fotos-servicos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.has_role('services', array['client'])
  );
create policy "fotos-servicos: o cliente, o profissional da marcação ou o admin lê" on storage.objects for select to authenticated
  using (
    bucket_id = 'fotos-servicos'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_area_admin('services')
      or exists (select 1 from public.bookings b
                 where name = any (b.photos) and public.is_professional_member(b.professional_id))
    )
  );
