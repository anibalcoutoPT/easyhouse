-- Contas de demonstração (SÓ local e staging — nunca em produção).
-- Password de todas: Demo1234!
-- Aplicado automaticamente por `pnpm db:reset`.

do $$
declare
  u record;
  uid uuid;
begin
  for u in
    select * from (values
      ('ana@demo.easyhouse.pt',    'Ana Costa',     'family',    'client',       false),
      ('carla@demo.easyhouse.pt',  'Carla Mendes',  null,        'client',       false),
      ('helena@demo.easyhouse.pt', 'Helena Duarte', 'mediator',  null,           false),
      ('paulo@demo.easyhouse.pt',  'Paulo Ribeiro', 'builder',   null,           false),
      ('sofia@demo.easyhouse.pt',  'Sofia Matos',   'inspector', null,           false),
      ('miguel@demo.easyhouse.pt', 'Miguel Santos', null,        'professional', false),
      ('joao@demo.easyhouse.pt',   'João Faria',    'admin',     null,           false),
      ('marta@demo.easyhouse.pt',  'Marta Lopes',   null,        'admin',        false),
      ('ines@demo.easyhouse.pt',   'Inês Carvalho', 'admin',     'admin',        true),
      -- contas em validação (sem papel até a administração decidir)
      ('rui@demo.easyhouse.pt',    'Rui Almeida',   null,        null,           false),
      ('tania@demo.easyhouse.pt',  'Tânia Rocha',   null,        null,           false),
      ('pedro@demo.easyhouse.pt',  'Pedro Lima',    null,        null,           false),
      -- clientes de exemplo de Serviços (marcações e avaliações do protótipo; não aparecem no login)
      ('luis@demo.easyhouse.pt',   'Luís Ferreira', null,        'client',       false),
      ('martar@demo.easyhouse.pt', 'Marta Ribeiro', null,        'client',       false),
      ('luisa@demo.easyhouse.pt',  'Luísa Pereira', null,        'client',       false),
      -- Trabalho (os papéis da área work vêm dos perfis, mais abaixo)
      ('andrei@demo.easyhouse.pt',  'Andrei Popescu', null,      null,           false),
      ('bikash@demo.easyhouse.pt',  'Bikash Thapa',   null,      null,           false),
      ('rogerio@demo.easyhouse.pt', 'Rogério Nunes',  null,      null,           false)
    ) as t(email, name, build_role, services_role, superadmin)
  loop
    uid := gen_random_uuid();

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', u.email,
      extensions.crypt('Demo1234!', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', jsonb_build_object('name', u.name),
      now(), now(), '', '', '', ''
    );

    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), uid, uid::text,
            jsonb_build_object('sub', uid::text, 'email', u.email, 'email_verified', true),
            'email', now(), now(), now());

    -- o trigger handle_new_user já criou o perfil
    update public.profiles set is_superadmin = u.superadmin where id = uid;

    if u.build_role is not null then
      insert into public.user_area_roles (user_id, area, role) values (uid, 'build', u.build_role);
    end if;
    if u.services_role is not null then
      insert into public.user_area_roles (user_id, area, role) values (uid, 'services', u.services_role);
    end if;
  end loop;
end $$;

-- Pedidos de conta (Novas contas no backoffice; ecrã de estado para quem está em validação).
-- Os documentos ficam por enviar: a pessoa envia-os no ecrã de estado.
insert into public.account_requests
  (user_id, requested_type, area, requested_role, data, status, admin_message, decided_by, decided_at, created_at)
select p.id, v.t, v.a, v.t, v.d::jsonb, v.s, v.m,
       (select id from public.profiles where email = v.by),
       case when v.by is not null or v.s = 'approved' then now() - v.ago::interval + interval '1 hour' end,
       now() - v.ago::interval
from (values
  ('rui@demo.easyhouse.pt',    'professional', 'services', '{"profession":"electrician","nif":"231456789","years":"12","activity":"yes"}', 'pending',  null, null, '1 day'),
  ('tania@demo.easyhouse.pt',  'builder',      'build',    '{"company":"Casa Viva Construções, Lda.","nif":"514876543","licence":"71234-PUB","licenceClass":"5"}', 'pending', null, null, '3 hours'),
  ('pedro@demo.easyhouse.pt',  'inspector',    'build',    '{"order":"OE 58211","nif":"226789012"}', 'info',
     'Falta o seguro de responsabilidade civil profissional. Envie a apólice em vigor.', 'joao@demo.easyhouse.pt', '11 days'),
  ('miguel@demo.easyhouse.pt', 'professional', 'services', '{"profession":"plumber"}', 'approved', null, 'marta@demo.easyhouse.pt', '34 days'),
  ('carla@demo.easyhouse.pt',  'client',       'services', '{}', 'approved', null, null, '32 days')
) as v(email, t, a, d, s, m, by, ago)
join public.profiles p on p.email = v.email;

update public.profiles set district = v.district, phone = v.phone
from (values
  ('rui@demo.easyhouse.pt',   'Porto',  '916 222 333'),
  ('tania@demo.easyhouse.pt', 'Braga',  '253 987 654'),
  ('pedro@demo.easyhouse.pt', 'Leiria', '917 111 222')
) as v(email, district, phone)
where profiles.email = v.email;

-- =============================================================================
-- Serviços (Etapa 2): profissionais, preços, vagas, avaliações, marcações, orçamentos e
-- manutenção do protótipo (st.pros, SERVS, st.bookings, st.oreq, st.manut).
-- =============================================================================
update public.profiles set district = 'Leiria'
where email in ('ana@demo.easyhouse.pt', 'carla@demo.easyhouse.pt');

create temp table pro_seed (code text primary key, id uuid not null default gen_random_uuid(), jobs integer) on commit drop;

do $$
declare
  r record;
  v_id uuid;
begin
  for r in
    select * from (values
      ('p1',  'Miguel Santos Canalizações', 'plumber',     'Leiria',         'Leiria', 4.9, 212, 25, 10, 12,   true,  'active'),
      ('p2',  'Canalizações Lis',           'plumber',     'Marinha Grande', 'Leiria', 4.6,  98, 22, 12, 30,   true,  'active'),
      ('p3',  'Tiago Montagens',            'handyman',    'Pombal',         'Leiria', 4.8, 156, 20,  8, 60,   false, 'active'),
      ('p4',  'Eletro Pombal',              'electrician', 'Pombal',         'Leiria', 4.7, 131, 28, 10, 20,   true,  'active'),
      ('p5',  'Carpintaria Mendes',         'carpenter',   'Leiria',         'Leiria', 4.9,  77, 30, 15, 180,  false, 'active'),
      ('p6',  'Remodela Já',                'mason',       'Leiria',         'Leiria', 4.5,  64, 27, 15, 120,  false, 'active'),
      ('p7',  'Obras Pinhal',               'mason',       'Pombal',         'Leiria', 4.6,  48, 25, 10, 120,  false, 'active'),
      ('p8',  'Cores do Lis',               'painter',     'Leiria',         'Leiria', 4.8,  90, 22, 10, 60,   false, 'active'),
      ('p9',  'Frio Centro',                'hvac',        'Leiria',         'Leiria', 4.7, 120, 35, 15, 40,   true,  'active'),
      ('p10', 'Desentope Já 24h',           'drains',      'Leiria',         'Leiria', 4.4, 203, 40, 20, 15,   true,  'active'),
      ('p11', 'Brilho Lar Limpezas',        'cleaning',    'Leiria',         'Leiria', 4.8, 310, 14,  5, 120,  false, 'active'),
      ('p12', 'Jardins do Centro',          'gardening',   'Pombal',         'Leiria', 4.7,  58, 18, 10, 180,  false, 'active'),
      ('p13', 'Vidros e Estores Lis',       'glazier',     'Leiria',         'Leiria', 4.6,  44, 26, 12, 45,   true,  'active'),
      ('p14', 'Chaves Rápidas',             'locksmith',   'Leiria',         'Leiria', 4.5,  87, 30, 15, 20,   true,  'active'),
      ('p15', 'Lisboa Eletricidade',        'electrician', 'Lisboa',         'Lisboa', 4.8, 240, 30, 12, 25,   true,  'active'),
      ('p16', 'Porto Canal',                'plumber',     'Porto',          'Porto',  4.7, 180, 26, 12, 30,   true,  'active'),
      ('p17', 'Bruno Reparações',           'handyman',    'Leiria',         'Leiria', 0.0,   0, 18,  8, null, false, 'pending')
    ) as t(code, name, cat, municipality, district, rating, jobs, hourly, callout, resp, urg, status)
  loop
    insert into public.professionals (name, category_key, municipality, district, hourly_rate_cents, callout_cents,
                                      response_minutes, accepts_emergencies, rating, jobs_count, status)
    values (r.name, r.cat, r.municipality, r.district, r.hourly * 100, r.callout * 100,
            r.resp, r.urg, r.rating, r.jobs, r.status)
    returning id into v_id;
    insert into pro_seed (code, id, jobs) values (r.code, v_id, r.jobs);

    -- Preços fechados como pserv() do protótipo: referência × ajuste × variação estável por profissional
    insert into public.service_offers (professional_id, service_key, price_cents)
    select v_id, c.key,
           (round(c.ref_price_cents / 100.0 * (0.9 + ((length(r.code) * 7 + r.jobs) % 20) / 100.0)) * 100)::integer
    from public.service_catalog c where c.category_key = r.cat;

    -- Vagas: quem aceita urgências tem vagas hoje (como vagas() do protótipo), os outros a partir de amanhã.
    insert into public.availability_slots (professional_id, starts_at)
    select v_id, ((now() at time zone 'Europe/Lisbon')::date + d + tm) at time zone 'Europe/Lisbon'
    from generate_series(0, 6) as d,
         unnest(case when r.urg then array['09:00', '14:00', '16:00', '18:30']::time[]
                     else array['10:00', '15:00']::time[] end) as tm
    where r.urg or d >= 1;
    if r.urg then
      insert into public.availability_slots (professional_id, starts_at)
      values (v_id, date_trunc('hour', now()) + interval '2 hours')
      on conflict do nothing;
    end if;
  end loop;
end $$;

-- Miguel Santos (miguel@demo) é o profissional p1
insert into public.professional_members (professional_id, user_id)
select s.id, p.id from pro_seed s, public.profiles p
where s.code = 'p1' and p.email = 'miguel@demo.easyhouse.pt';

-- Avaliações (as do protótipo; sem marcação associada)
insert into public.service_reviews (professional_id, author_label, scores, body, created_at)
select s.id, v.author, '{"punctuality":5,"quality":5,"fair_price":5,"cleanliness":5}'::jsonb, v.body, now() - v.ago::interval
from (values
  ('p1', 'Ana C.',   'Resolveu a fuga em meia hora e explicou o que tinha acontecido.', '12 days'),
  ('p1', 'Luísa P.', 'Muito profissional e preço justo.', '25 days')
) as v(code, author, body, ago)
join pro_seed s on s.code = v.code;
insert into public.service_reviews (professional_id, author_label, scores, body, created_at)
select s.id, null, '{"punctuality":5,"quality":5,"fair_price":5,"cleanliness":5}'::jsonb, 'Pontual, explicou tudo e deixou a casa limpa.', now() - interval '20 days'
from pro_seed s where s.code not in ('p1', 'p17');

-- Marcações do protótipo (R-301, R-288, R-305, R-299)
create temp table bk_seed on commit drop as
select * from (values
  ('ana@demo.easyhouse.pt',    'p3', 'quote',   null,                           'Montar roupeiro de 3 portas', 'Roupeiro novo, ainda na caixa.', 8500,  800,  'confirmed', 'tomorrow 09:00'),
  ('ana@demo.easyhouse.pt',    'p1', 'service', 'plumber.replace_cistern',      null, 'Autoclismo a pingar sem parar.',   8500,  1000, 'paid',      'past 19'),
  ('luis@demo.easyhouse.pt',   'p1', 'service', 'plumber.fix_leak',             null, 'Fuga no sifão do lava-loiça.',     4500,  1000, 'requested', 'today 18:30'),
  ('martar@demo.easyhouse.pt', 'p1', 'service', 'plumber.install_water_heater', null, 'Esquentador já comprado.',         12000, 1000, 'confirmed', 'tomorrow 14:00')
) as t(email, code, kind, service_key, title, description, price, callout, status, at);

insert into public.bookings (client_id, professional_id, kind, service_key, title, schedule_note, slot_id, slot_starts_at, description,
                             price_cents, callout_cents, service_fee_cents, commission_cents, payout_cents, status,
                             payment_mode, paid_at, guarantee_until, created_at, status_changed_at)
select p.id, s.id, b.kind, b.service_key, b.title, null, sl.id, w.at, b.description,
       b.price, b.callout, round((b.price + b.callout) * 0.03), 
       case when b.status = 'paid' then round((b.price + b.callout) * 0.12) end,
       case when b.status = 'paid' then (b.price + b.callout) - round((b.price + b.callout) * 0.12) end,
       b.status,
       case when b.status = 'paid' then 'simulated' end,
       case when b.status = 'paid' then w.at + interval '3 hours' end,
       case when b.status = 'paid' then w.at + interval '3 hours' + interval '30 days' end,
       least(now(), w.at) - interval '2 days', now()
from bk_seed b
join public.profiles p on p.email = b.email
join pro_seed s on s.code = b.code
cross join lateral (
  select case
    when b.at like 'past %' then now() - (split_part(b.at, ' ', 2) || ' days')::interval
    when b.at like 'today %' then ((now() at time zone 'Europe/Lisbon')::date + split_part(b.at, ' ', 2)::time) at time zone 'Europe/Lisbon'
    else ((now() at time zone 'Europe/Lisbon')::date + 1 + split_part(b.at, ' ', 2)::time) at time zone 'Europe/Lisbon'
  end as at
) w
left join public.availability_slots sl on sl.professional_id = s.id and sl.starts_at = w.at;

update public.availability_slots sl set is_booked = true
from public.bookings b where b.slot_id = sl.id;

-- Ganhos do Miguel neste mês (no protótipo: 1 840 € líquidos e 23 trabalhos) + um pedido recusado (96 % aceites)
insert into public.bookings (client_id, professional_id, kind, service_key, slot_starts_at, description,
                             price_cents, callout_cents, service_fee_cents, commission_cents, payout_cents, status,
                             payment_mode, paid_at, guarantee_until, created_at, status_changed_at)
select c.id, s.id, 'service', sv.key, pa, 'Trabalho concluído.',
       sv.price, 1000, round((sv.price + 1000) * 0.03), round((sv.price + 1000) * 0.12),
       (sv.price + 1000) - round((sv.price + 1000) * 0.12),
       'paid', 'simulated', pa, pa + interval '30 days', pa - interval '1 day', pa
from generate_series(1, 23) as i
cross join lateral (select date_trunc('month', now()) + (now() - date_trunc('month', now())) * (i / 24.0) as pa) t
join pro_seed s on s.code = 'p1'
join lateral (
  select o.service_key as key, o.price_cents as price from public.service_offers o
  where o.professional_id = s.id order by o.service_key offset (i % 3) limit 1
) sv on true
join public.profiles c on c.email = (array['luis@demo.easyhouse.pt', 'martar@demo.easyhouse.pt', 'luisa@demo.easyhouse.pt'])[1 + i % 3];

insert into public.bookings (client_id, professional_id, kind, service_key, slot_starts_at, description,
                             price_cents, callout_cents, service_fee_cents, status, cancelled_by, created_at)
select c.id, s.id, 'service', 'plumber.fix_leak', now() - interval '6 days', 'Pingo na torneira do jardim.',
       4500, 1000, 165, 'cancelled', 'professional', now() - interval '7 days'
from pro_seed s, public.profiles c
where s.code = 'p1' and c.email = 'luisa@demo.easyhouse.pt';

-- Pedidos de orçamento da Ana (O-51, O-52) com as propostas recebidas
do $$
declare
  v_ana uuid := (select id from public.profiles where email = 'ana@demo.easyhouse.pt');
  v_req uuid;
begin
  insert into public.service_quote_requests (client_id, title, category_key, description, created_at)
  values (v_ana, 'Remodelar casa de banho (5 m²)', 'mason', 'Trocar banheira por base de duche, azulejos e loiças.', now() - interval '17 days')
  returning id into v_req;
  insert into public.service_quote_request_targets (request_id, professional_id)
  select v_req, id from pro_seed where code in ('p6', 'p7');
  insert into public.service_proposals (request_id, professional_id, amount_cents, duration, includes)
  select v_req, s.id, v.amount, v.duration, v.includes
  from (values
    ('p6', 390000, '6 dias', 'Inclui loiças de gama média e retirada de entulho.'),
    ('p7', 435000, '5 dias', 'Inclui base de duche antiderrapante e torneira termostática.')
  ) as v(code, amount, duration, includes)
  join pro_seed s on s.code = v.code;

  insert into public.service_quote_requests (client_id, title, category_key, description, created_at)
  values (v_ana, 'Substituir esquentador antigo', 'plumber', 'Esquentador a gás com 15 anos. Pondero trocar por termoacumulador.', now() - interval '14 days')
  returning id into v_req;
  insert into public.service_quote_request_targets (request_id, professional_id)
  select v_req, id from pro_seed where code in ('p1', 'p2');
  insert into public.service_proposals (request_id, professional_id, amount_cents, duration, includes)
  select v_req, id, 78000, '1 dia', 'Esquentador ventilado de 11 L, instalado e testado.'
  from pro_seed where code = 'p2';
end $$;

-- Manutenção da casa (st.manut), para a Ana e a Carla
insert into public.maintenance_items (user_id, title_key, category_key, due_month, status)
select p.id, v.title_key, v.cat, (date_trunc('month', now()) + v.months * interval '1 month')::date, v.status
from public.profiles p
cross join (values
  ('heat_pump_service',    'hvac',        0, 'to_schedule'),
  ('gutter_cleaning',      'handyman',   -2, 'done'),
  ('panel_check',          'electrician', 3, 'reminder'),
  ('exterior_wood',        'painter',     5, 'reminder'),
  ('solar_panel_cleaning', 'cleaning',    4, 'reminder')
) as v(title_key, cat, months, status)
where p.email in ('ana@demo.easyhouse.pt', 'carla@demo.easyhouse.pt');

-- =============================================================================
-- Construir (Etapa 4): construtores, portefólios, avaliações, ofertas ECO, famílias da Helena,
-- obra da Ana (Ribeiro & Filhos), tarefas, mensagens, marcações, documentos e pedidos de orçamento
-- do protótipo (st.builders, portf, st.eco, st.familias, st.obra, st.tarefas, st.agenda, st.medmsgs,
-- st.docs, st.pedidos). Datas relativas a hoje, para a demonstração não envelhecer.
-- =============================================================================
create temp table bld_seed (code text primary key, id uuid not null default gen_random_uuid()) on commit drop;
create temp table fam_seed (code text primary key, id uuid not null default gen_random_uuid()) on commit drop;
insert into bld_seed (code) select 'c' || g from generate_series(1, 8) g;
insert into fam_seed (code) select 'f' || g from generate_series(1, 4) g;

insert into public.builders (id, code, trading_name, nif, municipality, district, solutions,
  price_min_m2_cents, price_max_m2_cents, hourly_rate_cents, next_start_date, ongoing_works, team_size,
  is_eco, is_certified_guaranteed, reliability_score, status, rating, reviews_count, response_rate_pct, profile_views)
select s.id, v.code, v.name, v.nif, v.mun, v.dist, v.sol, v.min * 100, v.max * 100, v.hour * 100, v.next::date,
       v.ongoing, v.team, v.eco, v.cert, v.rel, v.status, v.rating, v.n, v.resp, case when v.status = 'active' then 120 + v.rel * 3 else 0 end
from (values
  ('c1', 'Ribeiro & Filhos Construções', '508123456', 'Leiria',   'Leiria',   array['lsf', 'traditional'],     4.7, 38, 950,  1250, 28, '2027-02-15', 3, 14, true,  true,  86, 'active',  94),
  ('c2', 'Madeira Viva Casas',           '509234567', 'Coimbra',  'Coimbra',  array['wood'],                   4.9, 52, 780,  980,  30, '2027-01-12', 5, 22, true,  true,  92, 'active',  97),
  ('c3', 'Norte Modular',                '510345678', 'Braga',    'Braga',    array['modular', 'lsf'],         4.5, 27, 1100, 1400, 32, '2027-03-01', 4, 18, true,  false, 78, 'active',  88),
  ('c4', 'Atlântico Obras',              '507456789', 'Lisboa',   'Lisboa',   array['traditional'],            4.2, 61, 1250, 1600, 35, '2027-05-10', 7, 30, false, true,  74, 'active',  81),
  ('c5', 'Casa Passiva Alentejo',        '513567890', 'Évora',    'Évora',    array['passive', 'wood'],        4.8, 19, 1200, 1500, 33, '2027-02-01', 2, 9,  false, false, 81, 'active',  90),
  ('c6', 'Sotavento Construções',        '511678901', 'Loulé',    'Faro',     array['traditional', 'lsf'],     4.4, 33, 1150, 1450, 31, '2027-04-05', 5, 16, false, false, 70, 'active',  85),
  ('c7', 'Porto Steel Homes',            '514789012', 'Maia',     'Porto',    array['lsf'],                    4.6, 41, 900,  1150, 29, '2027-01-20', 4, 15, true,  true,  88, 'active',  93),
  ('c8', 'Construções Vale do Tejo',     '515890123', 'Santarém', 'Santarém', array['traditional', 'modular'], 0,   0,  1000, 1300, 27, '2027-02-20', 2, 11, false, false, 0,  'pending', 100)
) as v(code, name, nif, mun, dist, sol, rating, n, min, max, hour, next, ongoing, team, eco, cert, rel, status, resp)
join bld_seed s on s.code = v.code;

-- Paulo Ribeiro entra como Ribeiro & Filhos
insert into public.builder_members (builder_id, user_id)
select s.id, p.id from bld_seed s, public.profiles p where s.code = 'c1' and p.email = 'paulo@demo.easyhouse.pt';

-- Documentos: alvará IMPIC de todos os ativos; seguro da Ribeiro & Filhos expira em 24 dias (painel).
insert into public.builder_documents (builder_id, type, number, classes, valid_until, verification_status)
select b.id, 'impic_licence', 'IMPIC ' || (60000 + row_number() over (order by b.code) * 137), case when b.code = 'c1' then '4' else '3' end,
       current_date + 400, case when b.status = 'active' then 'valid' else 'pending' end
from public.builders b;
insert into public.builder_documents (builder_id, type, number, valid_until, verification_status)
select b.id, 'liability_insurance', 'RC-' || b.nif, current_date + case when b.code = 'c1' then 24 else 200 end,
       case when b.status = 'active' then 'valid' else 'pending' end
from public.builders b;

-- Portefólio (portf): T3 150 m² de 2025 e T2 105 m² de 2024 na primeira solução de cada construtor.
insert into public.portfolio_works (builder_id, typology, area_m2, solution, municipality, year,
  final_price_m2_cents, planned_months, actual_months, energy_class, verified)
select b.id, w.typ, w.area, b.solutions[1], b.municipality, w.year,
       round((b.price_min_m2_cents + b.price_max_m2_cents) / 200.0 * w.factor) * 100,
       w.planned, w.actual, case when b.is_eco then 'A+' else 'A' end, true
from public.builders b
cross join (values ('t3', 150, 2025, 1.0, 6, 6), ('t2', 105, 2024, 1.04, 8, 9)) as w(typ, area, year, factor, planned, actual)
where b.status = 'active';

-- Avaliações publicadas (aval)
insert into public.builder_reviews (builder_id, author_label, scores, body, created_at)
select s.id, v.author, jsonb_build_object('quality', v.n, 'schedule', v.n, 'price', v.n, 'communication', v.n), v.body, now() - v.ago * interval '1 day'
from (values
  ('c1', 'Marta S.', 5, 'Cumpriram o prazo ao dia e explicaram cada fase da obra.', 40),
  ('c1', 'João P.',  4, 'Bom acabamento, pequeno atraso na caixilharia.', 95),
  ('c2', 'Inês F.',  5, 'Casa montada em 4 meses, fatura de luz mínima.', 30),
  ('c3', 'Rui A.',   4, 'Módulos de boa qualidade, transporte foi caro.', 60),
  ('c4', 'Paula N.', 4, 'Obra sólida, mas o prazo derrapou dois meses.', 75),
  ('c5', 'Tiago L.', 5, 'Conforto térmico impressionante no verão alentejano.', 50),
  ('c6', 'Sara G.',  4, 'Equipa simpática, orçamento claro.', 20),
  ('c7', 'Hugo V.',  5, 'Rápidos e organizados, recomendo.', 35)
) as v(code, author, n, body, ago)
join bld_seed s on s.code = v.code;

-- Ofertas ECO (st.eco)
insert into public.eco_offers (ref, builder_id, solution, typologies, price_m2_cents, has_precert, checklist, level, status)
select v.ref, s.id, v.sol, v.typ, v.m2 * 100, true,
       '{"precert": true, "included_list": true, "eco_materials": true}', v.level, v.status
from (values
  ('E-201', 'c1', 'lsf',     'T2 e T3', 1050, 'eco_plus', 'approved'),
  ('E-214', 'c5', 'passive', 'T3',      1290, null,       'pending')
) as v(ref, code, sol, typ, m2, level, status)
join bld_seed s on s.code = v.code;

-- Famílias da Helena (st.familias). stage = índice de FASES (0–5).
insert into public.families (id, name, municipality, district, mediator_id, stage, next_action, alert)
select s.id, v.name, v.mun, v.dist, h.id, v.stage, v.next, v.alert
from (values
  ('f1', 'Ana e Rui Costa',       'Pombal',  'Leiria',  4, 'Acompanhar a vistoria da etapa 4', null),
  ('f2', 'Família Moreira',       'Coimbra', 'Coimbra', 2, 'Ligar à câmara sobre a licença',  'Licença pendente há 40 dias'),
  ('f3', 'Joana Lopes',           'Évora',   'Évora',   1, 'Visita ao terreno',               null),
  ('f4', 'Carlos e Mia Ferreira', 'Leiria',  'Leiria',  0, 'Primeira chamada',                'Novo pedido de acompanhamento')
) as v(code, name, mun, dist, stage, next, alert)
join fam_seed s on s.code = v.code
cross join public.profiles h
where h.email = 'helena@demo.easyhouse.pt';

insert into public.family_members (family_id, user_id)
select s.id, p.id from fam_seed s, public.profiles p where s.code = 'f1' and p.email = 'ana@demo.easyhouse.pt';

-- Próximos passos (st.tarefas)
insert into public.family_tasks (family_id, title, owner, due_date, done, done_at)
select s.id, v.title, v.owner, current_date + v.due, v.done, case when v.done then now() - interval '5 days' end
from (values
  ('Escolher azulejos da casa de banho no showroom', 'family',   6,  false),
  ('Confirmar com o banco a tranche da etapa 4',     'mediator', 3,  false),
  ('Enviar ficha técnica da habitação provisória',   'mediator', 11, false),
  ('Assinar alteração ao projeto (tomadas extra)',   'family',   -4, true)
) as v(title, owner, due, done)
cross join fam_seed s where s.code = 'f1';

-- Agenda da Helena (st.agenda)
insert into public.appointments (family_id, mediator_id, starts_at, subject)
select s.id, f.mediator_id, ((current_date + v.days) + v.at) at time zone 'Europe/Lisbon', v.subject
from (values
  ('f2', 1, time '10:00', 'Chamada com a câmara de Coimbra'),
  ('f3', 3, time '15:00', 'Visita ao terreno'),
  ('f1', 4, time '11:00', 'Vistoria da etapa 4 com a fiscal, em obra')
) as v(code, days, at, subject)
join fam_seed s on s.code = v.code
join public.families f on f.id = s.id;

-- Conversa com a Helena (st.medmsgs). A última da Helena ainda não foi lida (unreadFam = 1).
insert into public.family_messages (family_id, author_id, author_role, body, read_by_family_at, read_by_mediator_at, created_at)
select s.id, p.id, v.role, v.body, v.read_fam, now() - interval '20 hours', v.at
from (values
  ('helena@demo.easyhouse.pt', 'mediator', 'Bom dia! A fiscal confirmou a vistoria da cobertura para dia 28, às 11h. Eu também vou estar em obra. Querem juntar-se a nós?', null::timestamptz, now() - interval '1 day' - interval '1 hour'),
  ('ana@demo.easyhouse.pt',    'family',   'Sim, vamos os dois. Obrigado Helena!', now() - interval '1 day', now() - interval '1 day')
) as v(email, role, body, read_fam, at)
join public.profiles p on p.email = v.email
cross join fam_seed s where s.code = 'f1';

-- Documentos da casa (st.docs)
insert into public.family_documents (family_id, type_key, status, sort)
select s.id, v.type_key, v.status, v.sort
from (values
  ('land_register', 'validated', 1), ('pip', 'validated', 2), ('architecture_project', 'validated', 3),
  ('building_licence', 'validated', 4), ('guarantee_contract', 'validated', 5), ('completion_policy', 'validated', 6),
  ('technical_sheet', 'pending', 7), ('energy_certificate', 'pending', 8)
) as v(type_key, status, sort)
cross join fam_seed s where s.code = 'f1';

-- Obra Casa Garantida da Ana (st.obra): 3 de 7 etapas pagas, a 4.ª aguarda vistoria.
with p as (
  insert into public.projects (family_id, builder_id, title, municipality, district, contract_value_cents,
                               mediation_fee_pct, success_fee_pct, guarantee_policy_ref, escrow_ref, inspector_id)
  select f.id, b.id, 'T3 LSF ECO, 128 m²', 'Pombal', 'Leiria', 12400000, 2, 1.5, 'GC-2026-0412', 'ESC-2026-0412',
         (select id from public.profiles where email = 'sofia@demo.easyhouse.pt')
  from fam_seed f, bld_seed b where f.code = 'f1' and b.code = 'c1'
  returning id
)
insert into public.project_stages (project_id, ord, name_key, pct, status)
select p.id, v.ord, v.name_key, v.pct, v.status
from p cross join (values
  (1, 'award_site', 10, 'paid'), (2, 'foundations', 15, 'paid'), (3, 'structure', 20, 'paid'),
  (4, 'roof_envelope', 15, 'inspection'), (5, 'installations', 15, 'pending'), (6, 'finishes', 15, 'pending'),
  (7, 'completion', 10, 'pending')
) as v(ord, name_key, pct, status);

-- Relatórios da fiscal (st.obra.rel) e a vistoria da etapa 4, pedida pelo Paulo e atribuída à Sofia.
insert into public.inspections (project_id, stage_id, inspector_id, requested_by, requested_at, visit_due_at,
                                status, checklist, assessment, decided_at)
select s.project_id, s.id, i.id, pb.id, v.decided - interval '3 days', v.decided, v.status,
       case when v.status = 'approved' then (select jsonb_agg(true) from generate_series(1, public.stage_checklist_size(s.ord)))
            else '[]'::jsonb end,
       v.body, case when v.status = 'approved' then v.decided end
from (values
  (1, 'pedro@demo.easyhouse.pt', 'approved', timestamptz '2026-07-08 15:00+01', 'Licença, estaleiro e seguro confirmados.'),
  (2, 'sofia@demo.easyhouse.pt', 'approved', timestamptz '2026-09-02 15:00+01', 'Uma sapata corrigida e revista no mesmo dia. Aprovada.'),
  (3, 'sofia@demo.easyhouse.pt', 'approved', timestamptz '2026-10-28 15:00+00', 'Estrutura LSF conforme projeto de estabilidade. Sem não conformidades.'),
  (4, 'sofia@demo.easyhouse.pt', 'requested', now() + interval '3 days', null)
) as v(ord, email, status, decided, body)
join public.project_stages s on s.ord = v.ord
join public.projects p on p.id = s.project_id and p.escrow_ref = 'ESC-2026-0412'
join public.profiles i on i.email = v.email
join public.profiles pb on pb.email = 'paulo@demo.easyhouse.pt';

-- Caução simulada coerente com as etapas pagas: depósitos 1–4, libertações e taxa de sucesso 1–3,
-- metade da mediação na adjudicação (approve_stage faz o mesmo a partir daqui).
insert into public.escrow_movements (project_id, stage_id, type, amount_cents, created_at)
select p.id, s.id, m.type, m.amount, now() - make_interval(days => (8 - s.ord) * 30)
from public.projects p
join public.project_stages s on s.project_id = p.id
cross join lateral (
  select round(p.contract_value_cents * s.pct / 100.0)::bigint as amount_stage,
         round(round(p.contract_value_cents * s.pct / 100.0) * p.success_fee_pct / 100.0)::bigint as success
) a
cross join lateral (values
  ('deposit', a.amount_stage, s.ord <= 4),
  ('release', a.amount_stage - a.success, s.status = 'paid'),
  ('fee_success', a.success, s.status = 'paid'),
  ('fee_mediation_award', round(round(p.contract_value_cents * p.mediation_fee_pct / 100.0) / 2.0)::bigint, s.ord = 1 and s.status = 'paid')
) as m(type, amount, keep)
where p.escrow_ref = 'ESC-2026-0412' and m.keep;

-- Pedidos de orçamento (st.pedidos): P-1042 à Norte Modular, já orçamentado; P-1051 à Ribeiro & Filhos, por responder.
do $$
declare
  v_fam uuid := (select id from fam_seed where code = 'f1');
  v_ana uuid := (select id from public.profiles where email = 'ana@demo.easyhouse.pt');
  v_req uuid;
  v_quote uuid;
begin
  insert into public.quote_requests (ref, family_id, builder_id, typology, area_m2, solution, district,
                                     budget_min_cents, budget_max_cents, status, created_by, created_at)
  values ('P-1042', v_fam, (select id from bld_seed where code = 'c3'), 't3', 140, 'modular', 'Braga',
          15000000, 18000000, 'quoted', v_ana, now() - interval '27 days')
  returning id into v_req;

  insert into public.quotes (quote_request_id, builder_id, weeks, valid_until, total_turnkey_cents, created_at)
  values (v_req, (select id from bld_seed where code = 'c3'), 26, current_date + 13, 0, now() - interval '20 days')
  returning id into v_quote;
  -- quote(140, 1250, [licenciamento, arranjos exteriores, ligações], [renováveis])
  insert into public.quote_lines (quote_id, chapter_key, state, amount_cents)
  select v_quote, c.key,
         case when c.key in ('licensing', 'landscaping', 'utility_connections') then 'excluded'
              when c.key = 'renewables' then 'optional' else 'included' end,
         case when c.key in ('licensing', 'landscaping', 'utility_connections') then 0
              else (round(140 * 1250 * c.share / 10) * 10 * 100)::bigint end
  from public.quote_chapters c;
  update public.quotes set total_turnkey_cents =
    (select sum(amount_cents) from public.quote_lines where quote_id = v_quote and state = 'included')
  where id = v_quote;

  insert into public.quote_requests (ref, family_id, builder_id, typology, area_m2, solution, district,
                                     budget_min_cents, budget_max_cents, status, created_by, created_at)
  values ('P-1051', v_fam, (select id from bld_seed where code = 'c1'), 'annex_t0', 35, 'lsf', 'Leiria',
          3500000, 4500000, 'sent', v_ana, now() - interval '16 days');
end $$;

-- ---------------------------------------------------------------------------
-- Backoffice Serviços: reclamação Q-12 do protótipo (garantia de 30 dias) sobre a Desentope Já 24h
-- ---------------------------------------------------------------------------
with b as (
  insert into public.bookings (client_id, professional_id, kind, service_key, slot_starts_at, description,
                               price_cents, callout_cents, service_fee_cents, commission_cents, payout_cents, status,
                               payment_mode, paid_at, guarantee_until, created_at, status_changed_at)
  select c.id, p.id, 'service', 'drains.unclog_stack', now() - interval '5 days', 'Cano da cozinha entupido.',
         8000, 2000, 300, 1200, 8800, 'paid', 'simulated', now() - interval '5 days', now() + interval '25 days',
         now() - interval '6 days', now() - interval '5 days'
  from public.profiles c, public.professionals p
  where c.email = 'luisa@demo.easyhouse.pt' and p.name = 'Desentope Já 24h'
  returning id, client_id
)
insert into public.complaints (booking_id, client_id, type, body, created_at)
select b.id, b.client_id, 'guarantee', 'O cano voltou a entupir 5 dias depois do serviço.', now() - interval '2 hours' from b;

-- ---------------------------------------------------------------------------
-- Backoffice Construir (st.casos, st.den do protótipo)
-- ---------------------------------------------------------------------------
-- Construções Vale do Tejo (c8) pediu a verificação há 2 dias (SLA de 3 dias úteis)
update public.builders set verification_requested_at = now() - interval '2 days' where code = 'c8';

-- Caso S-88: dúvida da Carla vinda do assistente, a responder até amanhã às 10:00
insert into public.support_cases (ref, area, origin, user_id, body, contact_due_at, resolution_due_at, created_at)
select 'S-88', 'build', 'ai', p.id, 'Dúvida sobre crédito à habitação para casa modular.',
       (date_trunc('day', now() at time zone 'Europe/Lisbon') + interval '1 day 10 hours') at time zone 'Europe/Lisbon',
       (date_trunc('day', now() at time zone 'Europe/Lisbon') + interval '1 day 10 hours') at time zone 'Europe/Lisbon',
       now() - interval '3 hours'
from public.profiles p where p.email = 'carla@demo.easyhouse.pt';

-- Denúncia D-7: avaliação de 2 estrelas à Atlântico Obras (já contada na nota 4,2 e nas 61 avaliações)
with r as (
  insert into public.builder_reviews (builder_id, author_label, scores, body, created_at)
  select b.id, 'Carlos D.', '{"quality":2,"schedule":2,"price":2,"communication":2}'::jsonb, 'Prometeram começar em março e nunca apareceram.', now() - interval '4 days'
  from public.builders b where b.code = 'c4'
  returning id
)
insert into public.review_reports (ref, review_id, reason, created_at)
select 'D-7', r.id, 'O construtor diz que este cliente nunca contratou a obra.', now() - interval '20 hours' from r;

-- ---------------------------------------------------------------------------
-- Gestão da obra e Plano Pro (docs/08, fluxos 9 e 10)
-- ---------------------------------------------------------------------------
-- Código da equipa da Ribeiro & Filhos (entrada da equipa na app: RIB-4821 + PIN).
update public.builders set team_code = 'RIB-4821' where code = 'c1';

-- Prazos da obra da Ana: começou há 5 meses, entrega daqui a 4 meses; a etapa 4 já devia ter acabado há 3 dias.
update public.projects set starts_on = current_date - 150, due_on = current_date + 120
where escrow_ref = 'ESC-2026-0412';
update public.project_stages s set planned_end_on = current_date + v.d
from (values (1, -125), (2, -90), (3, -40), (4, -3), (5, 40), (6, 90), (7, 120)) as v(ord, d),
     public.projects p
where p.id = s.project_id and p.escrow_ref = 'ESC-2026-0412' and s.ord = v.ord;

do $$
declare
  v_work uuid := (select w.id from public.site_works w join public.projects p on p.id = w.project_id
                  where p.escrow_ref = 'ESC-2026-0412');
  v_builder uuid := (select id from public.builders where code = 'c1');
  v_paulo uuid := (select id from public.profiles where email = 'paulo@demo.easyhouse.pt');
  v_ana uuid := (select id from public.profiles where email = 'ana@demo.easyhouse.pt');
  v_rui uuid := gen_random_uuid();
  v_tiago uuid := gen_random_uuid();
  v_rui_m uuid; v_tiago_m uuid; v_diary uuid; v_ext uuid; v_ext_work uuid;
  u record;
begin
  -- Equipa do Paulo: Rui (encarregado, PIN 482915) e Tiago (PIN 123456). Contas técnicas, sem email real.
  for u in select * from (values (v_rui, 'Rui Pereira', '482915'), (v_tiago, 'Tiago Marques', '123456')) as t(id, name, pin)
  loop
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token)
    values ('00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated',
      'w-' || u.id || '@equipa.easyhouse.invalid', extensions.crypt(u.pin, extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', jsonb_build_object('name', u.name, 'crew', true),
      now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), u.id, u.id::text,
            jsonb_build_object('sub', u.id::text, 'email', 'w-' || u.id || '@equipa.easyhouse.invalid', 'email_verified', true),
            'email', now(), now(), now());
    insert into public.user_area_roles (user_id, area, role) values (u.id, 'build', 'site_worker');
  end loop;

  insert into public.crew_members (builder_id, user_id, name, lead) values (v_builder, v_rui, 'Rui Pereira', true)
  returning id into v_rui_m;
  insert into public.crew_members (builder_id, user_id, name, lead) values (v_builder, v_tiago, 'Tiago Marques', false)
  returning id into v_tiago_m;
  insert into public.crew_rates (crew_member_id, hourly_cost_cents) values (v_rui_m, 1500), (v_tiago_m, 1200);
  perform public.crew_set_pin(v_rui_m, '482915');
  perform public.crew_set_pin(v_tiago_m, '123456');
  insert into public.crew_assignments (crew_member_id, work_id) values (v_rui_m, v_work), (v_tiago_m, v_work);

  update public.site_works set labour_chapter_key = 'roof', today_task = 'Fechar a cobertura do lado norte e vedar a janela da sala',
         today_task_on = current_date where id = v_work;

  -- Presenças: ontem os dois (8h–17h); hoje o Rui já chegou, o Tiago ainda não.
  insert into public.time_entries (work_id, crew_member_id, day, started_at, ended_at, chapter_key)
  select v_work, m, current_date - 1,
         ((current_date - 1) + time '08:00') at time zone 'Europe/Lisbon',
         ((current_date - 1) + time '17:00') at time zone 'Europe/Lisbon', 'roof'
  from unnest(array[v_rui_m, v_tiago_m]) as m;
  insert into public.time_entries (work_id, crew_member_id, day, started_at, chapter_key)
  values (v_work, v_rui_m, current_date, (current_date + time '08:00') at time zone 'Europe/Lisbon', 'roof');

  -- Despesas nos capítulos já feitos (orçamento = contrato × peso do capítulo). Fundações 8 % acima do previsto.
  insert into public.expenses (work_id, chapter_key, kind, supplier, supplier_nif, spent_on, net_cents, vat_cents,
                               total_cents, status, source, created_by)
  select v_work, v.ch, v.kind, v.sup, v.nif, current_date - v.ago, v.net, round(v.net * 0.23)::bigint,
         v.net + round(v.net * 0.23)::bigint, 'confirmed', 'manual', v_paulo
  from (values
    ('design',      'subcontract', 'Atelier Linha Reta, Lda.',     '514223344', 150, 610000),
    ('licensing',   'other',       'Câmara Municipal de Pombal',   '506334499', 140, 240000),
    ('site_safety', 'equipment',   'Andaimes Centro, Lda.',        '509887766', 130, 255000),
    ('earthworks',  'subcontract', 'Terraplenagens Pombalenses',   '507112233', 120, 390000),
    ('foundations', 'material',    'Betões do Lis, S.A.',          '500998877', 100, 720000),
    ('foundations', 'subcontract', 'Cofragens Leiria, Lda.',       '508776655', 95,  351000),
    ('structure',   'material',    'Perfisa — Aço Leve, S.A.',     '503445566', 70,  1650000),
    ('structure',   'subcontract', 'Montagens LSF Centro',         '512667788', 55,  480000),
    ('transport',   'other',       'Transportes Ribeiro & Lopes',  '505443322', 60,  360000),
    ('roof',        'material',    'Painéis Sandwich Norte, Lda.', '510556677', 12,  310000)
  ) as v(ch, kind, sup, nif, ago, net);
  -- Uma despesa por confirmar (veio de uma foto).
  insert into public.expenses (work_id, chapter_key, kind, supplier, spent_on, total_cents, status, source, created_by)
  values (v_work, 'roof', 'material', 'Leroy Leiria', current_date - 1, 18450, 'draft', 'photo', v_paulo);

  -- Entradas de hoje e de ontem (fotos de exemplo: pnpm seed:photos).
  insert into public.site_entries (work_id, kind, photo_path, body, author_id, happened_at, status) values
    (v_work, 'photo', v_work || '/demo-cobertura.png', 'Cobertura norte a meio', v_rui,
       (current_date + time '10:15') at time zone 'Europe/Lisbon', 'seen'),
    (v_work, 'missing_material', null, 'Faltam 20 placas OSB de 12 mm para a cobertura', v_rui,
       (current_date + time '09:40') at time zone 'Europe/Lisbon', 'new'),
    (v_work, 'problem', v_work || '/demo-janela.png', 'Entra água pela janela da sala quando chove', v_tiago,
       ((current_date - 1) + time '15:20') at time zone 'Europe/Lisbon', 'seen');

  -- Diário partilhado com a família (ontem e há 3 dias).
  insert into public.site_diary (work_id, day, work_done, who_present, problems, shared_with_family, created_by)
  values (v_work, current_date - 1, 'Colocação das placas da cobertura do lado sul. Preparação da janela da sala.',
          'Rui Pereira, Tiago Marques', 'Entrada de água na janela da sala; vamos vedar amanhã.', true, v_paulo)
  returning id into v_diary;
  insert into public.site_diary_photos (diary_id, photo_path, shared) values
    (v_diary, v_work || '/demo-cobertura.png', true), (v_diary, v_work || '/demo-janela.png', false);
  insert into public.site_diary (work_id, day, work_done, who_present, shared_with_family, created_by)
  values (v_work, current_date - 3, 'Montagem da estrutura da cobertura e primeiras placas.', 'Rui Pereira, Tiago Marques', true, v_paulo)
  returning id into v_diary;
  insert into public.site_diary_photos (diary_id, photo_path, shared) values (v_diary, v_work || '/demo-estrutura.png', true);

  -- Trabalho a mais por aprovar pela Ana.
  perform set_config('app.internal', 'on', true);
  insert into public.change_orders (work_id, description, photo_path, amount_cents, extra_days, chapter_key, status, sent_at, created_by, created_at)
  values (v_work, 'Tomadas extra na cozinha', v_work || '/demo-cozinha.png', 48000, 2, 'electrical', 'sent',
          now() - interval '1 day', v_paulo, now() - interval '1 day');
  perform set_config('app.internal', 'off', true);
  insert into public.notifications (user_id, kind, params, url, created_at)
  values (v_ana, 'notif.changeOrderSent', '{"text":"Tomadas extra na cozinha","amount_cents":48000,"days":2}',
          '/construir/familia/obra', now() - interval '1 day');

  -- Plano Pro em teste (faltam 18 dias).
  insert into public.builder_subscriptions (builder_id, plan, status, trial_used, trial_ends_at, simulated, created_at)
  values (v_builder, 'pro', 'trial', true, now() + interval '18 days', true, now() - interval '12 days');

  -- Obra externa (só Pro): remodelação na Marinha Grande.
  insert into public.external_projects (builder_id, name, client_name, address, municipality, contract_value_cents,
                                        starts_on, due_on, created_by, created_at)
  values (v_builder, 'Remodelação de moradia, Marinha Grande', 'Henrique Lopes', 'Rua da Vidreira, 14',
          'Marinha Grande', 3800000, current_date - 30, current_date + 45, v_paulo, now() - interval '30 days')
  returning id into v_ext;
  insert into public.external_project_stages (external_project_id, ord, name, pct, planned_end_on, status) values
    (v_ext, 1, 'Demolições', 20, current_date - 20, 'done'),
    (v_ext, 2, 'Canalização e eletricidade', 30, current_date + 5, 'in_progress'),
    (v_ext, 3, 'Acabamentos', 40, current_date + 35, 'pending'),
    (v_ext, 4, 'Limpeza e entrega', 10, current_date + 45, 'pending');
  select id into v_ext_work from public.site_works where external_project_id = v_ext;
  insert into public.expenses (work_id, chapter_key, kind, supplier, supplier_nif, spent_on, net_cents, vat_cents,
                               total_cents, status, source, created_by) values
    (v_ext_work, 'earthworks', 'subcontract', 'Demolições Silva', '511223344', current_date - 22, 95000, 21850, 116850, 'confirmed', 'manual', v_paulo),
    (v_ext_work, 'plumbing_gas', 'material', 'Canalizações do Oeste', '509334455', current_date - 4, 132000, 30360, 162360, 'confirmed', 'manual', v_paulo);
  insert into public.crew_assignments (crew_member_id, work_id) values (v_rui_m, v_ext_work);
end $$;

-- Construtor no plano Gratuito, já no limite de obras (fluxo 10): Nuno Pires, Porto Steel Homes (c7),
-- com duas obras da Casa Garantida (famílias sem mediadora atribuída).
do $$
declare
  v_nuno uuid := gen_random_uuid();
  v_builder uuid := (select id from public.builders where code = 'c7');
  v_fam uuid; v_proj uuid;
  f record;
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token)
  values ('00000000-0000-0000-0000-000000000000', v_nuno, 'authenticated', 'authenticated', 'nuno@demo.easyhouse.pt',
    extensions.crypt('Demo1234!', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{"name":"Nuno Pires"}', now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_nuno, v_nuno::text,
          jsonb_build_object('sub', v_nuno::text, 'email', 'nuno@demo.easyhouse.pt', 'email_verified', true),
          'email', now(), now(), now());
  insert into public.user_area_roles (user_id, area, role) values (v_nuno, 'build', 'builder');
  insert into public.builder_members (builder_id, user_id) values (v_builder, v_nuno);
  update public.builders set team_code = 'POR-3307' where id = v_builder;

  for f in select * from (values
    ('Marta e Luís Sousa', 'Maia', 'T3 LSF, 132 m²', 13200000, 18),
    ('Pedro Antunes', 'Matosinhos', 'T2 LSF, 98 m²', 10100000, 9)
  ) as t(name, mun, title, value, ago)
  loop
    insert into public.families (name, municipality, district, stage) values (f.name, f.mun, 'Porto', 4)
    returning id into v_fam;
    insert into public.projects (family_id, builder_id, title, municipality, district, contract_value_cents,
                                 mediation_fee_pct, success_fee_pct, starts_on, due_on, created_at)
    values (v_fam, v_builder, f.title, f.mun, 'Porto', f.value, 2, 1.5, current_date - f.ago, current_date + 150 - f.ago,
            now() - make_interval(days => f.ago))
    returning id into v_proj;
    insert into public.project_stages (project_id, ord, name_key, pct, status, planned_end_on)
    select v_proj, v.ord, v.name_key, v.pct, case when v.ord = 1 then 'in_progress' else 'pending' end,
           current_date - f.ago + v.d
    from (values (1, 'award_site', 10, 25), (2, 'foundations', 15, 50), (3, 'structure', 20, 75),
                 (4, 'roof_envelope', 15, 95), (5, 'installations', 15, 115), (6, 'finishes', 15, 135),
                 (7, 'completion', 10, 150)) as v(ord, name_key, pct, d);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Trabalho (Parte 2): empresas, ofertas e quem procura trabalho.
--   paulo   — Ribeiro & Filhos Construções (empresa verificada) com 2 ofertas publicadas.
--   rogerio — Obras Rápidas (verificação pendente): não pode publicar.
--   andrei  — pedreiro, 11 anos, Gondomar/Porto/Valongo/Maia, carta B, formação de segurança.
--   bikash  — pedreiro, 6 anos, Porto e Matosinhos.
--   miguel  — já é profissional de Serviços; também por conta própria verificado (eletricista, certificado IMPIC).
-- O salário mínimo é um valor de demonstração (SMN 2026: 920 €); em produção define-o o admin no backoffice.
-- ---------------------------------------------------------------------------
insert into public.settings (key, value) values ('min_wage_monthly_cents', '92000')
on conflict (key) do update set value = excluded.value;

do $$
declare
  v_paulo uuid := (select id from public.profiles where email = 'paulo@demo.easyhouse.pt');
  v_rogerio uuid := (select id from public.profiles where email = 'rogerio@demo.easyhouse.pt');
  v_andrei uuid := (select id from public.profiles where email = 'andrei@demo.easyhouse.pt');
  v_bikash uuid := (select id from public.profiles where email = 'bikash@demo.easyhouse.pt');
  v_miguel uuid := (select id from public.profiles where email = 'miguel@demo.easyhouse.pt');
  v_joao uuid := (select id from public.profiles where email = 'joao@demo.easyhouse.pt');
  v_ribeiro uuid;
  v_miguel_biz uuid;
  v_offer uuid;
begin
  insert into public.business_profiles (user_id, kind, legal_name, nif, impic_number, impic_kind,
    insurance_policy_file, insurance_insurer, insurance_valid_until, hq_concelho_id, phone, email,
    verification_status, verified_by, verified_at, verification_notes, expires_at, created_at)
  values (v_paulo, 'company', 'Ribeiro & Filhos Construções, Lda.', '508123456', '45210-PUB', 'alvara',
    null, 'Fidelidade', current_date + 200, '1009', '244 812 300', 'obras@ribeiro-filhos.demo',
    'verified', v_joao, now() - interval '20 days', 'Alvará e seguro confirmados.', now() - interval '20 days' + interval '6 months',
    now() - interval '30 days')
  returning id into v_ribeiro;

  insert into public.business_profiles (user_id, kind, legal_name, nif, impic_number, impic_kind,
    insurance_insurer, insurance_valid_until, hq_concelho_id, phone, email, created_at)
  values (v_rogerio, 'company', 'Obras Rápidas, Lda.', '516234987', '88123-PUB', 'alvara',
    'Tranquilidade', current_date + 300, '1312', '222 333 444', 'geral@obrasrapidas.demo', now() - interval '2 days');

  insert into public.business_profiles (user_id, kind, legal_name, nif, impic_number, impic_kind,
    insurance_insurer, insurance_valid_until, hq_concelho_id, phone, email,
    verification_status, verified_by, verified_at, verification_notes, expires_at, created_at)
  values (v_miguel, 'self_employed', 'Miguel Santos', '245678123', '17654-CER', 'certificado',
    'Ageas', current_date + 250, '1306', '913 222 111', 'miguel@demo.easyhouse.pt',
    'verified', v_joao, now() - interval '10 days', 'Certificado IMPIC e seguro confirmados.', now() - interval '10 days' + interval '6 months',
    now() - interval '15 days')
  returning id into v_miguel_biz;

  -- Emprego: Pedreiro ×2, Gondomar, a termo 6 meses, 1.450–1.650 €, com refeições.
  insert into public.job_offers (business_id, kind, vacancies, concelho_id, start_date, contract_type, duration_months,
    schedule, salary_min_cents, salary_max_cents, requirements, notes, status, created_by, created_at)
  values (v_ribeiro, 'employment', 2, '1304', current_date + 14, 'fixed_term', 6, 'full_time', 145000, 165000,
    '{"safety_training": true}', 'Obra de moradias em Gondomar. Horário das 8h às 17h.', 'published', v_paulo, now() - interval '3 days')
  returning id into v_offer;
  insert into public.job_offer_trades (offer_id, trade_id) select v_offer, id from public.catalog_items where list_key = 'trades' and key = 'mason';
  insert into public.job_offer_includes (offer_id, item_id) select v_offer, id from public.catalog_items where list_key = 'job_includes' and key = 'meals';

  -- Subempreitada: instalação elétrica, Maia, a orçamentar.
  insert into public.job_offers (business_id, kind, vacancies, concelho_id, start_date, price_mode, notes, status, created_by, created_at)
  values (v_ribeiro, 'subcontract', 1, '1306', current_date + 30, 'quote',
    'Instalação elétrica de uma moradia T3 em LSF (projeto aprovado).', 'published', v_paulo, now() - interval '1 day')
  returning id into v_offer;
  insert into public.job_offer_trades (offer_id, trade_id) select v_offer, id from public.catalog_items where list_key = 'trades' and key = 'electrician';

  -- Quem procura trabalho
  insert into public.worker_profiles (user_id, display_name, available_from, languages, driving_licence, safety_training, about, consent_at, last_active_at)
  values
    (v_andrei, 'Andrei Popescu', current_date + 7, array['ro', 'pt-PT', 'en'], 'b', true,
     'Pedreiro com 11 anos de experiência em moradias e reabilitação.', now() - interval '12 days', now() - interval '1 day'),
    (v_bikash, 'Bikash Thapa', current_date, array['ne', 'en', 'hi'], 'none', false,
     'Pedreiro. Alvenaria e reboco.', now() - interval '5 days', now() - interval '2 days'),
    (v_miguel, 'Miguel Santos', current_date + 21, array['pt-PT', 'en'], 'b', true,
     'Eletricista por conta própria, certificado IMPIC.', now() - interval '15 days', now());
  update public.profiles set phone = '912 345 678' where id = v_andrei;
  update public.profiles set phone = '931 222 444' where id = v_bikash;

  insert into public.worker_trades (worker_id, trade_id, years)
  select w, i.id, y from (values (v_andrei, 'mason', 11), (v_bikash, 'mason', 6), (v_miguel, 'electrician', 14)) as t(w, k, y)
  join public.catalog_items i on i.list_key = 'trades' and i.key = t.k;

  insert into public.worker_areas (worker_id, concelho_id) values
    (v_andrei, '1304'), (v_andrei, '1312'), (v_andrei, '1315'), (v_andrei, '1306'),
    (v_bikash, '1312'), (v_bikash, '1308'),
    (v_miguel, '1306'), (v_miguel, '1312'), (v_miguel, '1308');
end $$;

-- ---------------------------------------------------------------------------
-- Push (só local): a BD acorda a rota /api/push/enviar do servidor de desenvolvimento.
-- O segredo é um valor de demonstração (o mesmo que a rota aceita fora de produção sem PUSH_WEBHOOK_SECRET).
-- Os avisos de demonstração contam como já enviados.
-- ---------------------------------------------------------------------------
update public.notifications set push_sent_at = now() where push_sent_at is null;
insert into private.push_config (url, secret)
values ('http://host.docker.internal:3000/api/push/enviar', 'local-push-secret-demo')
on conflict (id) do update set url = excluded.url, secret = excluded.secret;
