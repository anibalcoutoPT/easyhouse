-- Pedidos de conta, documentos e pedidos de acesso (pgTAP). Correr com: pnpm exec supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

create or replace function pg_temp.login_as(p_email text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', (select id from auth.users where email = p_email), 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

-- O utilizador vê só o seu pedido
select pg_temp.login_as('rui@demo.easyhouse.pt');
select is((select count(*)::int from public.account_requests), 1, 'Utilizador vê só o seu pedido de conta');
update public.account_requests set status = 'approved' where user_id = auth.uid();
select is((select status from public.account_requests), 'pending', 'Utilizador não aprova o seu próprio pedido (RLS)');
select is((select count(*)::int from public.user_area_roles), 0, 'Conta por validar não tem papel');

-- Admin de Serviços vê só os pedidos de Serviços
reset role;
select pg_temp.login_as('marta@demo.easyhouse.pt');
select is((select count(*)::int from public.account_requests where area = 'services'), 3, 'Admin de Serviços vê os pedidos de Serviços');
select is((select count(*)::int from public.account_requests where area = 'build'), 0, 'Admin de Serviços não vê pedidos de Construir');
update public.account_requests set status = 'rejected'
  where user_id = (select id from public.profiles where email = 'tania@demo.easyhouse.pt');
reset role;
select is((select status from public.account_requests r join public.profiles p on p.id = r.user_id where p.email = 'tania@demo.easyhouse.pt'),
  'pending', 'Admin de Serviços não altera pedidos de Construir');

-- Admin de Construir vê os de Construir e decide; a decisão fica registada
select pg_temp.login_as('joao@demo.easyhouse.pt');
select is((select count(*)::int from public.account_requests), 2, 'Admin de Construir vê os pedidos de Construir');
update public.account_requests set status = 'info', admin_message = 'Envie o seguro.'
  where user_id = (select id from public.profiles where email = 'tania@demo.easyhouse.pt');
reset role;
select is((select decided_by from public.account_requests r join public.profiles p on p.id = r.user_id where p.email = 'tania@demo.easyhouse.pt'),
  (select id from public.profiles where email = 'joao@demo.easyhouse.pt'), 'A decisão regista quem decidiu');
select ok(exists (select 1 from public.audit_log where entity = 'account_requests' and action = 'status:info'), 'A decisão fica em audit_log');

-- Direção vê todos
select pg_temp.login_as('ines@demo.easyhouse.pt');
select is((select count(*)::int from public.account_requests), 5, 'Direção vê todos os pedidos de conta');

-- Quem recebeu pedido de informação pode voltar a pôr o pedido em análise, e nada mais
reset role;
select pg_temp.login_as('pedro@demo.easyhouse.pt');
select throws_ok(
  $$ update public.account_requests set status = 'pending', admin_message = null where user_id = auth.uid() $$,
  'Não pode decidir o seu próprio pedido de conta'
);
select lives_ok(
  $$ update public.account_requests set status = 'pending' where user_id = auth.uid() $$,
  'Responder ao pedido de informação volta a pôr o pedido em análise'
);

-- Pedidos de acesso a uma área
reset role;
select pg_temp.login_as('carla@demo.easyhouse.pt');
select lives_ok(
  $$ insert into public.area_access_requests (user_id, area) values (auth.uid(), 'build') $$,
  'Cliente pode pedir acesso a Construir'
);
select throws_ok(
  $$ insert into public.area_access_requests (user_id, area) values (auth.uid(), 'services') $$,
  '42501', null, 'Não pede acesso a uma área onde já tem papel'
);

select * from finish();
rollback;
