-- Testes do backoffice (pgTAP): Novas contas, Verificação, Reclamações, Utilizadores e acessos, Receita.
-- Quem pode decidir, quem é bloqueado, regras de cada decisão e registo em audit_log / email_outbox.
-- Correr com: pnpm supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(54);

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

create or replace function pg_temp.affected(p_sql text) returns integer language plpgsql as $$
declare n integer;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end $$;

-- Dados de apoio (como postgres)
select set_config('t.rui', (select id::text from public.profiles where email = 'rui@demo.easyhouse.pt'), true);
select set_config('t.tania', (select id::text from public.profiles where email = 'tania@demo.easyhouse.pt'), true);
select set_config('t.pedro', (select id::text from public.profiles where email = 'pedro@demo.easyhouse.pt'), true);
select set_config('t.carla', (select id::text from public.profiles where email = 'carla@demo.easyhouse.pt'), true);
select set_config('t.marta', (select id::text from public.profiles where email = 'marta@demo.easyhouse.pt'), true);
select set_config('t.req_rui', (select r.id::text from public.account_requests r join public.profiles p on p.id = r.user_id where p.email = 'rui@demo.easyhouse.pt'), true);
select set_config('t.req_tania', (select r.id::text from public.account_requests r join public.profiles p on p.id = r.user_id where p.email = 'tania@demo.easyhouse.pt'), true);
select set_config('t.req_pedro', (select r.id::text from public.account_requests r join public.profiles p on p.id = r.user_id where p.email = 'pedro@demo.easyhouse.pt'), true);
select set_config('t.p17', (select id::text from public.professionals where name = 'Bruno Reparações'), true);
select set_config('t.q12', (select id::text from public.complaints where ref = 'Q-12'), true);
-- Um pedido de acesso da Carla a Construir (fluxo 2)
insert into public.area_access_requests (user_id, area) values (pg_temp.v('carla'), 'build');
select set_config('t.acc_carla', (select id::text from public.area_access_requests where user_id = pg_temp.v('carla')), true);

-- ---------------------------------------------------------------------------
-- Novas contas
-- ---------------------------------------------------------------------------
-- Admin de Construir (João) não decide pedidos de Serviços; nem a vê
select pg_temp.login_as('joao@demo.easyhouse.pt');
select is((select count(*)::int from public.account_requests where id = pg_temp.v('req_rui')), 0, 'Admin de Construir não vê pedidos de Serviços');
select throws_ok($$ select public.decide_account_request(pg_temp.v('req_rui'), 'approve', null,
  array['identity','tax_activity','liability_insurance','profession_matches']) $$,
  'admin.err.forbidden', 'Admin de Construir não decide pedidos de Serviços');

-- Profissional, cliente e anónimo não decidem
select pg_temp.login_as('miguel@demo.easyhouse.pt');
select throws_ok($$ select public.decide_account_request(pg_temp.v('req_rui'), 'reject', null, '{}', null, 'no_insurance') $$,
  'admin.err.forbidden', 'Profissional não decide pedidos de conta');
set local role anon;
select throws_ok($$ select public.decide_account_request(pg_temp.v('req_rui'), 'reject', null, '{}', null, 'no_insurance') $$,
  '42501', null, 'Anónimo não chama a função');

-- Marta (admin de Serviços): checklist incompleta é recusada
select pg_temp.login_as('marta@demo.easyhouse.pt');
select is((select count(*)::int from public.account_requests where area = 'services' and status = 'pending'), 1, 'Marta vê o pedido do Rui por validar');
select throws_ok($$ select public.decide_account_request(pg_temp.v('req_rui'), 'approve', null, array['identity','tax_activity']) $$,
  'admin.err.checklist', 'Aprovar sem todos os pontos da verificação é recusado');
select throws_ok($$ select public.decide_account_request(pg_temp.v('req_rui'), 'approve', 'admin',
  array['identity','tax_activity','liability_insurance','profession_matches']) $$,
  'admin.err.adminRole', 'Admin de área não dá o papel de administração');
select throws_ok($$ select public.decide_account_request(pg_temp.v('req_rui'), 'approve', 'family',
  array['identity','tax_activity','liability_insurance','profession_matches']) $$,
  'admin.err.role', 'Papel de outra área é recusado');
select throws_ok($$ select public.decide_account_request(pg_temp.v('req_rui'), 'info', null, '{}', '   ') $$,
  'admin.err.message', 'Pedir informação exige mensagem');
select throws_ok($$ select public.decide_account_request(pg_temp.v('req_rui'), 'reject', null, '{}', null, 'porque sim') $$,
  'admin.err.reason', 'Recusar exige um dos motivos');
select throws_ok($$ select public.decide_account_request(pg_temp.v('req_rui'), 'talvez') $$,
  'admin.err.invalid', 'Decisão desconhecida é recusada');

-- Marta não pode escrever diretamente em user_area_roles (só a Direção) nem decidir o próprio pedido
select is(pg_temp.affected($$ update public.user_area_roles set role = 'admin' where user_id = pg_temp.v('rui') $$), 0,
  'Admin de área não altera papéis diretamente');

-- Pedir informação → o Rui vê a mensagem e responde (volta a pendente) → aprovar
select lives_ok($$ select public.decide_account_request(pg_temp.v('req_rui'), 'info', null, '{}', 'Envie o seguro em vigor.') $$,
  'Marta pede informação ao Rui');
select is((select status from public.account_requests where id = pg_temp.v('req_rui')), 'info', 'Pedido fica à espera do utilizador');
select is((select decided_by from public.account_requests where id = pg_temp.v('req_rui')), pg_temp.v('marta'), 'Fica registado quem pediu');

select pg_temp.login_as('rui@demo.easyhouse.pt');
select is((select admin_message from public.account_requests where user_id = pg_temp.v('rui')), 'Envie o seguro em vigor.', 'O Rui vê a mensagem da equipa');
select is((select template from public.email_outbox where user_id = pg_temp.v('rui')), 'account_info', 'O Rui recebe o email do pedido de informação');
select throws_ok($$ select public.decide_account_request(pg_temp.v('req_rui'), 'reject', null, '{}', null, 'no_insurance') $$,
  'admin.err.forbidden', 'O Rui não decide o próprio pedido');
select is(pg_temp.affected($$ update public.account_requests set status = 'pending' where user_id = pg_temp.v('rui') $$), 1,
  'O Rui responde e o pedido volta a Por validar');

select pg_temp.login_as('marta@demo.easyhouse.pt');
select lives_ok($$ select public.decide_account_request(pg_temp.v('req_rui'), 'approve', 'professional',
  array['identity','tax_activity','liability_insurance','profession_matches']) $$, 'Marta aprova o Rui com a checklist completa');
select throws_ok($$ select public.decide_account_request(pg_temp.v('req_rui'), 'reject', null, '{}', null, 'no_insurance') $$,
  'admin.err.decided', 'Pedido já decidido não volta a ser decidido');

select pg_temp.login_as('rui@demo.easyhouse.pt');
select is((select role from public.user_area_roles where user_id = pg_temp.v('rui') and area = 'services'), 'professional',
  'O Rui passa a Profissional em Serviços');
select is((select p.status from public.professionals p join public.professional_members m on m.professional_id = p.id
           where m.user_id = pg_temp.v('rui')), 'pending', 'A ficha do Rui fica para a Verificação de profissionais');
select is((select p.category_key from public.professionals p join public.professional_members m on m.professional_id = p.id
           where m.user_id = pg_temp.v('rui')), 'electrician', 'Com a profissão indicada no registo');
select is((select count(*)::int from public.email_outbox where user_id = pg_temp.v('rui') and template = 'account_approved'), 1,
  'O Rui recebe o email de aprovação');
select is((select count(*)::int from public.email_outbox), 2, 'Cada pessoa só vê os seus emails');

-- João (admin de Construir) recusa a Tânia com motivo e nota; aprova o Pedro como Fiscal
select pg_temp.login_as('joao@demo.easyhouse.pt');
select lives_ok($$ select public.decide_account_request(pg_temp.v('req_tania'), 'reject', null, '{}', 'Classe 5 caducada.', 'licence_invalid') $$,
  'João recusa a Tânia');
select is((select reject_reason_key || '|' || reject_reason from public.account_requests where id = pg_temp.v('req_tania')),
  'licence_invalid|Classe 5 caducada.', 'Motivo e nota ficam guardados');
select lives_ok($$ select public.decide_account_request(pg_temp.v('req_pedro'), 'approve', null,
  array['order_active','no_builder_link','professional_liability_insurance']) $$, 'João aprova o Pedro (estava à espera de informação)');
select is((select granted_role from public.account_requests where id = pg_temp.v('req_pedro')), 'inspector', 'Papel pedido por omissão');

select pg_temp.login_as('pedro@demo.easyhouse.pt');
select is((select role from public.user_area_roles where user_id = pg_temp.v('pedro')), 'inspector', 'O Pedro passa a Fiscal em Construir');

-- Auditoria
set local role postgres;
select ok((select count(*) from public.audit_log where entity = 'account_requests' and entity_id = pg_temp.v('req_rui')
           and action in ('status:info', 'status:pending', 'status:approved')) = 3, 'As três mudanças do pedido do Rui ficam em audit_log');
select ok(exists (select 1 from public.audit_log where entity = 'user_area_roles' and entity_id = pg_temp.v('rui')
                  and actor_id = pg_temp.v('marta')), 'O papel dado ao Rui fica em audit_log com a Marta como autora');

-- ---------------------------------------------------------------------------
-- Verificação de profissionais
-- ---------------------------------------------------------------------------
select pg_temp.login_as('joao@demo.easyhouse.pt');
select throws_ok($$ select public.verify_professional(pg_temp.v('p17'), array['identity','tax_activity','liability_insurance','certification']) $$,
  'admin.err.forbidden', 'Admin de Construir não verifica profissionais');
select pg_temp.login_as('marta@demo.easyhouse.pt');
select throws_ok($$ select public.verify_professional(pg_temp.v('p17'), array['identity']) $$,
  'admin.err.checklist', 'Verificação exige os quatro pontos');
select lives_ok($$ select public.verify_professional(pg_temp.v('p17'), array['identity','tax_activity','liability_insurance','certification']) $$,
  'Marta aprova o Bruno Reparações');
select is((select status from public.professionals where id = pg_temp.v('p17')), 'active', 'Fica ativo e visível na pesquisa');
select throws_ok($$ select public.verify_professional(pg_temp.v('p17'), array['identity','tax_activity','liability_insurance','certification']) $$,
  'admin.err.decided', 'Não se aprova duas vezes');

-- ---------------------------------------------------------------------------
-- Reclamações
-- ---------------------------------------------------------------------------
select pg_temp.login_as('miguel@demo.easyhouse.pt');
select throws_ok($$ select public.resolve_complaint(pg_temp.v('q12'), 'refund') $$, 'admin.err.forbidden', 'Profissional não resolve reclamações');
select pg_temp.login_as('marta@demo.easyhouse.pt');
select throws_ok($$ select public.resolve_complaint(pg_temp.v('q12'), 'desconto') $$, 'admin.err.invalid', 'Só garantia ou reembolso');
select lives_ok($$ select public.resolve_complaint(pg_temp.v('q12'), 'guarantee') $$, 'Marta ativa a garantia');
select is((select status || '|' || resolution from public.complaints where id = pg_temp.v('q12')), 'resolved|guarantee', 'Reclamação resolvida');
set local role postgres;
select ok(exists (select 1 from public.email_outbox where template = 'complaint_resolved'), 'O cliente é avisado por email');

-- ---------------------------------------------------------------------------
-- Utilizadores e acessos (só Direção)
-- ---------------------------------------------------------------------------
select pg_temp.login_as('marta@demo.easyhouse.pt');
select is((select count(*)::int from public.admin_users()), 0, 'Admin de área não lista utilizadores e acessos');
select throws_ok($$ select public.set_area_role(pg_temp.v('carla'), 'build', 'family') $$, 'admin.err.forbidden', 'Admin de área não muda acessos');
select throws_ok($$ select public.log_impersonation(pg_temp.v('carla')) $$, 'admin.err.forbidden', 'Admin de área não entra como outra pessoa');
select is(pg_temp.affected($$ update public.settings set value = '{"paidJobsPerMonth":1}' where key = 'services_revenue' $$), 0,
  'Admin de área não altera as hipóteses de receita');

select pg_temp.login_as('ines@demo.easyhouse.pt');
select ok((select count(*) from public.admin_users()) >= 15, 'Direção lista todos os utilizadores');
select throws_ok($$ select public.set_area_role((select id from public.profiles where email = 'ines@demo.easyhouse.pt'), 'build', null) $$,
  'admin.err.self', 'Ninguém altera os próprios acessos');
select lives_ok($$ select public.set_area_role(pg_temp.v('carla'), 'build', 'family') $$, 'Inês dá à Carla o papel Família em Construir');
select is((select status from public.area_access_requests where id = pg_temp.v('acc_carla')), 'approved', 'O pedido de acesso da Carla fica fechado');
select is(public.log_impersonation(pg_temp.v('carla')), 'carla@demo.easyhouse.pt', '"Entrar como" devolve o email da pessoa');
select is(pg_temp.affected($$ update public.settings set value = '{"paidJobsPerMonth":2000,"avgTicketCents":9500,"proSubscribers":38,"casaTranquilaSubscribers":210}' where key = 'services_revenue' $$), 1,
  'Direção altera as hipóteses de receita');
select ok(exists (select 1 from public.audit_log where action = 'impersonate' and entity_id = pg_temp.v('carla'))
          and exists (select 1 from public.audit_log where action = 'update:services_revenue'),
  '"Entrar como" e a alteração da receita ficam em audit_log');

select * from finish();
rollback;
