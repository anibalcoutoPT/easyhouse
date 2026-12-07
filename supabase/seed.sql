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
      ('luisa@demo.easyhouse.pt',  'Luísa Pereira', null,        'client',       false)
    ) as t(email, name, build_role, services_role, superadmin)
  loop
    uid := gen_random_uuid();

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', u.email,
      crypt('Demo1234!', gen_salt('bf')), now(),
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
insert into public.service_reviews (professional_id, author_label, punctuality, quality, fair_price, cleanliness, body, created_at)
select s.id, v.author, 5, 5, 5, 5, v.body, now() - v.ago::interval
from (values
  ('p1', 'Ana C.',   'Resolveu a fuga em meia hora e explicou o que tinha acontecido.', '12 days'),
  ('p1', 'Luísa P.', 'Muito profissional e preço justo.', '25 days')
) as v(code, author, body, ago)
join pro_seed s on s.code = v.code;
insert into public.service_reviews (professional_id, author_label, punctuality, quality, fair_price, cleanliness, body, created_at)
select s.id, null, 5, 5, 5, 5, 'Pontual, explicou tudo e deixou a casa limpa.', now() - interval '20 days'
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
