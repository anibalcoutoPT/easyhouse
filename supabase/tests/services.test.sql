-- Testes de acesso de Serviços (pgTAP), linha a linha da matriz de docs/02-acessos.md:
-- para cada recurso, um acesso permitido, um bloqueio e o isolamento entre utilizadores com o mesmo papel.
-- Correr com: pnpm supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(51);

create or replace function pg_temp.login_as(p_email text) returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims',
    json_build_object('sub', (select id from auth.users where email = p_email), 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

create or replace function pg_temp.v(p_key text) returns uuid language sql as $$
  select current_setting('t.' || p_key)::uuid;
$$;

-- Dados de apoio (como postgres): Miguel = p1; Rui passa a profissional da "Canalizações Lis" (p2),
-- para testar o isolamento entre dois profissionais.
select set_config('t.miguel_pro', (select id::text from public.professionals where name = 'Miguel Santos Canalizações'), true);
select set_config('t.lis_pro', (select id::text from public.professionals where name = 'Canalizações Lis'), true);
select set_config('t.pending_pro', (select id::text from public.professionals where status = 'pending'), true);
select set_config('t.slot', (select id::text from public.availability_slots
  where professional_id = pg_temp.v('miguel_pro') and not is_booked and starts_at > now() + interval '1 hour'
  order by starts_at limit 1), true);
select set_config('t.ana_paid', (select b.id::text from public.bookings b join public.profiles p on p.id = b.client_id
  where p.email = 'ana@demo.easyhouse.pt' and b.status = 'paid'), true);
select set_config('t.mason_req', (select id::text from public.service_quote_requests where category_key = 'mason'), true);
insert into public.user_area_roles (user_id, area, role)
  select id, 'services', 'professional' from public.profiles where email = 'rui@demo.easyhouse.pt';
insert into public.professional_members (professional_id, user_id)
  select pg_temp.v('lis_pro'), id from public.profiles where email = 'rui@demo.easyhouse.pt';

-- ---------------------------------------------------------------------------
-- Catálogos
-- ---------------------------------------------------------------------------
select pg_temp.login_as('carla@demo.easyhouse.pt');
select is((select count(*)::int from public.room_problems where room_key = 'kitchen'), 4, 'Catálogo: a cozinha tem 4 problemas (ROOMS)');
select is((select category_key from public.room_problems where key = 'kitchen.dripping_tap'), 'plumber', 'Catálogo: torneira a pingar → canalizador');

-- ---------------------------------------------------------------------------
-- Profissionais ativos: cliente lê; profissional edita o seu; admin tudo; Direção lê; outros nada
-- ---------------------------------------------------------------------------
select is((select count(*)::int from public.professionals), 16, 'Cliente vê os 16 profissionais ativos');
select is((select count(*)::int from public.professionals where id = pg_temp.v('pending_pro')), 0, 'Cliente não vê profissionais em verificação');
select is_empty($$ update public.professionals set hourly_rate_cents = 1 where id = pg_temp.v('miguel_pro') returning id $$,
  'Cliente não altera profissionais');

select pg_temp.login_as('miguel@demo.easyhouse.pt');
select is((select count(*)::int from public.professionals), 1, 'Profissional só vê o seu perfil');
select isnt_empty($$ update public.professionals set hourly_rate_cents = 2600, accepts_emergencies = true
  where id = pg_temp.v('miguel_pro') returning id $$, 'Profissional edita o seu preço por hora');
select is_empty($$ update public.professionals set hourly_rate_cents = 1 where id = pg_temp.v('lis_pro') returning id $$,
  'Profissional não edita outro profissional');
select throws_ok($$ update public.professionals set rating = 5 where id = pg_temp.v('miguel_pro') $$,
  'services.err.forbiddenField', 'Profissional não altera a sua avaliação');

select pg_temp.login_as('helena@demo.easyhouse.pt');
select is((select count(*)::int from public.professionals), 0, 'Sem papel em Serviços não vê profissionais');

select pg_temp.login_as('marta@demo.easyhouse.pt');
select is((select count(*)::int from public.professionals), 17, 'Admin de Serviços vê todos, incluindo em verificação');

-- ---------------------------------------------------------------------------
-- Marcações: cliente as suas; profissional as suas; admin tudo; só por funções
-- ---------------------------------------------------------------------------
select pg_temp.login_as('carla@demo.easyhouse.pt');
select throws_ok($$ select public.create_booking(pg_temp.v('miguel_pro'), 'service', 'plumber.fix_leak', pg_temp.v('slot'), 'curto') $$,
  'services.err.describe', 'Marcação sem descrição suficiente é recusada');
select lives_ok($$ select set_config('t.carla_bk', public.create_booking(pg_temp.v('miguel_pro'), 'service', 'plumber.fix_leak',
  pg_temp.v('slot'), 'Torneira a pingar (cozinha). Pinga mesmo fechada.')::text, true) $$, 'Cliente marca visita numa vaga livre');
select is((select status from public.bookings where id = pg_temp.v('carla_bk')), 'requested', 'Marcação com conta do profissional fica em "requested"');
select is((select price_cents + callout_cents from public.bookings where id = pg_temp.v('carla_bk')), 5300,
  'Preço vem dos preços fechados do profissional (43 € + 10 € deslocação), não do browser');
select throws_ok($$ select public.create_booking(pg_temp.v('miguel_pro'), 'service', 'plumber.fix_leak', pg_temp.v('slot'), 'Outra marcação na mesma vaga') $$,
  'services.err.slotTaken', 'A mesma vaga não pode ser marcada duas vezes');
select is((select count(*)::int from public.bookings where client_id <> auth.uid()), 0, 'Cliente só vê as suas marcações');
select throws_ok($$ insert into public.bookings (client_id, professional_id, kind, price_cents) values (auth.uid(), pg_temp.v('miguel_pro'), 'visit', 1) $$,
  '42501', null, 'Cliente não cria marcações diretamente (só por create_booking)');
select throws_ok($$ select public.booking_transition(pg_temp.v('carla_bk'), 'confirmed') $$,
  'services.err.transition', 'Cliente não aceita a sua própria marcação');

select pg_temp.login_as('ana@demo.easyhouse.pt');
select is((select count(*)::int from public.bookings where id = pg_temp.v('carla_bk')), 0, 'Outro cliente não vê a marcação da Carla');
select throws_ok($$ select public.booking_transition(pg_temp.v('carla_bk'), 'cancelled') $$,
  'services.err.notFound', 'Outro cliente não cancela a marcação da Carla');

select pg_temp.login_as('rui@demo.easyhouse.pt');
select is((select count(*)::int from public.bookings where id = pg_temp.v('carla_bk')), 0, 'Outro profissional não vê a marcação do Miguel');
select throws_ok($$ select public.booking_transition(pg_temp.v('carla_bk'), 'confirmed') $$,
  'services.err.notFound', 'Outro profissional não aceita a marcação do Miguel');

select pg_temp.login_as('miguel@demo.easyhouse.pt');
select ok((select count(*) from public.bookings where id = pg_temp.v('carla_bk')) = 1, 'Profissional vê a marcação dirigida a si');
select lives_ok($$ select public.booking_transition(pg_temp.v('carla_bk'), 'confirmed') $$, 'Profissional aceita');
select throws_ok($$ select public.booking_transition(pg_temp.v('carla_bk'), 'done') $$,
  'services.err.transition', 'Não salta de "confirmed" para "done"');
select lives_ok($$ select public.booking_transition(pg_temp.v('carla_bk'), 'on_the_way') $$, 'Profissional: Estou a caminho');
select lives_ok($$ select public.booking_transition(pg_temp.v('carla_bk'), 'done') $$, 'Profissional: Trabalho concluído');
select throws_ok($$ select public.mark_booking_paid(pg_temp.v('carla_bk'), auth.uid(), 'simulated', 0, 0, 0) $$,
  '42501', null, 'Ninguém marca como pago a partir do browser (só o servidor)');

select pg_temp.login_as('marta@demo.easyhouse.pt');
select ok((select count(*) from public.bookings) > 25, 'Admin de Serviços vê todas as marcações');

select pg_temp.login_as('ines@demo.easyhouse.pt');
select ok((select count(*) from public.bookings) > 25, 'Direção lê todas as marcações');

-- Pagamento pelo servidor (service role)
select set_config('role', 'service_role', true);
select throws_ok($$ select public.mark_booking_paid(pg_temp.v('carla_bk'), (select id from public.profiles where email = 'ana@demo.easyhouse.pt'), 'simulated', 159, 636, 4664) $$,
  'services.err.notFound', 'O servidor só marca como pago em nome do cliente da marcação');
select lives_ok($$ select public.mark_booking_paid(pg_temp.v('carla_bk'), (select id from public.profiles where email = 'carla@demo.easyhouse.pt'), 'simulated', 159, 636, 4664) $$,
  'Servidor marca como pago depois de "Trabalho concluído"');
select ok((select guarantee_until > now() + interval '29 days' from public.bookings where id = pg_temp.v('carla_bk')), 'Pagamento abre a garantia de 30 dias');

-- ---------------------------------------------------------------------------
-- Pedidos de orçamento e propostas: cliente os seus; profissional os dirigidos a si
-- ---------------------------------------------------------------------------
select pg_temp.login_as('carla@demo.easyhouse.pt');
select is((select (public.create_quote_request('Trocar torneiras', 'plumber', 'Duas torneiras na cozinha.') ->> 'sent')::int), 3,
  'Pedido de orçamento enviado aos 3 profissionais mais bem avaliados');
select is((select count(*)::int from public.service_quote_requests where client_id <> auth.uid()), 0, 'Cliente só vê os seus pedidos de orçamento');

select pg_temp.login_as('miguel@demo.easyhouse.pt');
select is((select count(*)::int from public.service_quote_requests where title = 'Trocar torneiras'), 1, 'Profissional vê o pedido dirigido a si');
select is((select count(*)::int from public.service_quote_requests where id = pg_temp.v('mason_req')), 0, 'Profissional não vê pedidos dirigidos a outros');
select lives_ok($$ insert into public.service_proposals (request_id, professional_id, amount_cents, duration, includes)
  select id, pg_temp.v('miguel_pro'), 69000, '1 dia', 'Duas torneiras monocomando.' from public.service_quote_requests where title = 'Trocar torneiras' $$,
  'Profissional envia proposta a pedido dirigido a si');
select throws_ok($$ insert into public.service_proposals (request_id, professional_id, amount_cents) values (pg_temp.v('mason_req'), pg_temp.v('miguel_pro'), 1000) $$,
  '42501', null, 'Profissional não envia proposta a pedido que não lhe foi dirigido');

select pg_temp.login_as('ana@demo.easyhouse.pt');
select is((select count(*)::int from public.service_proposals p join public.service_quote_requests r on r.id = p.request_id
  where r.title = 'Trocar torneiras'), 0, 'Outro cliente não vê as propostas da Carla');

-- ---------------------------------------------------------------------------
-- Avaliações: cliente escreve nas suas marcações pagas; profissional responde
-- ---------------------------------------------------------------------------
select throws_ok($$ insert into public.service_reviews (booking_id, client_id, professional_id, scores)
  values (pg_temp.v('carla_bk'), auth.uid(), pg_temp.v('miguel_pro'), '{"punctuality":5,"quality":5,"fair_price":5,"cleanliness":5}') $$,
  '42501', null, 'Cliente não avalia marcações de outro cliente');
select lives_ok($$ insert into public.service_reviews (booking_id, client_id, professional_id, scores, body)
  values (pg_temp.v('ana_paid'), auth.uid(), pg_temp.v('miguel_pro'), '{"punctuality":5,"quality":4,"fair_price":5,"cleanliness":5}', 'Rápido e limpo.') $$,
  'Cliente avalia a sua marcação paga');
select is((select status from public.bookings where id = pg_temp.v('ana_paid')), 'reviewed', 'Depois da avaliação a marcação fica "reviewed"');

select pg_temp.login_as('miguel@demo.easyhouse.pt');
select isnt_empty($$ update public.service_reviews set reply = 'Obrigado!' where booking_id = pg_temp.v('ana_paid') returning id $$,
  'Profissional responde à avaliação');
select throws_ok($$ update public.service_reviews set scores = '{"punctuality":1,"quality":1,"fair_price":1,"cleanliness":1}' where booking_id = pg_temp.v('ana_paid') $$,
  'services.err.forbiddenField', 'Profissional não altera as estrelas');

-- ---------------------------------------------------------------------------
-- Reclamações (garantia): cliente cria e vê as suas; profissional não vê; admin gere
-- ---------------------------------------------------------------------------
select pg_temp.login_as('ana@demo.easyhouse.pt');
select lives_ok($$ select public.report_booking_problem(pg_temp.v('ana_paid'), 'guarantee', 'Voltou a pingar dois dias depois.') $$,
  'Cliente usa a garantia numa marcação paga');
select pg_temp.login_as('carla@demo.easyhouse.pt');
select is((select count(*)::int from public.complaints), 0, 'Outro cliente não vê a reclamação');
select pg_temp.login_as('miguel@demo.easyhouse.pt');
select is((select count(*)::int from public.complaints), 0, 'Profissional não vê reclamações');
select pg_temp.login_as('marta@demo.easyhouse.pt');
select ok((select count(*) from public.complaints where client_id <> auth.uid()) >= 1, 'Admin de Serviços vê as reclamações (de todos os clientes)');

-- Manutenção: só a própria; só passa de "por marcar" a "marcado"
select pg_temp.login_as('carla@demo.easyhouse.pt');
select throws_ok($$ update public.maintenance_items set status = 'done' where status = 'reminder' $$,
  'services.err.forbiddenField', 'Cliente não marca lembretes como feitos');

select * from finish();
rollback;
