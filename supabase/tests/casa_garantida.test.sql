-- Testes de acesso da Casa Garantida, fiscal e mediadora (pgTAP), segundo docs/02-acessos.md:
-- obras e etapas, vistorias, caução simulada, casos de apoio, mensagens e carteira da mediadora.
-- Para cada regra: o acesso permitido, o bloqueio e o isolamento entre utilizadores com o mesmo papel.
-- Correr com: pnpm supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(66);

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

-- Dados de apoio (como postgres). Para o isolamento:
--  * Pedro passa a fiscal (sem obras atribuídas);
--  * Tânia passa a construtora da Norte Modular (c3);
--  * Luís passa a família da "Família Moreira" (f2);
--  * Rui passa a mediadora (sem famílias).
select set_config('t.project', (select id::text from public.projects where escrow_ref = 'ESC-2026-0412'), true);
select set_config('t.ana_fam', (select id::text from public.families where name = 'Ana e Rui Costa'), true);
select set_config('t.f2', (select id::text from public.families where name = 'Família Moreira'), true);
select set_config('t.f4', (select id::text from public.families where name = 'Carlos e Mia Ferreira'), true);
select set_config('t.insp4', (select id::text from public.inspections where status = 'requested'), true);
select set_config('t.stage5', (select s.id::text from public.project_stages s where s.project_id = pg_temp.v('project') and s.ord = 5), true);
select set_config('t.stage6', (select s.id::text from public.project_stages s where s.project_id = pg_temp.v('project') and s.ord = 6), true);
insert into public.user_area_roles (user_id, area, role)
  select id, 'build', 'inspector' from public.profiles where email = 'pedro@demo.easyhouse.pt';
insert into public.user_area_roles (user_id, area, role)
  select id, 'build', 'builder' from public.profiles where email = 'tania@demo.easyhouse.pt';
insert into public.builder_members (builder_id, user_id)
  select b.id, p.id from public.builders b, public.profiles p where b.code = 'c3' and p.email = 'tania@demo.easyhouse.pt';
insert into public.user_area_roles (user_id, area, role)
  select id, 'build', 'family' from public.profiles where email = 'luis@demo.easyhouse.pt';
insert into public.family_members (family_id, user_id)
  select pg_temp.v('f2'), id from public.profiles where email = 'luis@demo.easyhouse.pt';
insert into public.user_area_roles (user_id, area, role)
  select id, 'build', 'mediator' from public.profiles where email = 'rui@demo.easyhouse.pt';

-- ---------------------------------------------------------------------------
-- Obra Casa Garantida, etapas, vistorias e caução: quem vê
-- ---------------------------------------------------------------------------
select pg_temp.login_as('ana@demo.easyhouse.pt');
select is((select count(*)::int from public.projects), 1, 'Família vê a sua obra');
select is((select count(*)::int from public.inspections), 4, 'Família lê as vistorias da sua obra');
select ok((select count(*) from public.escrow_movements) > 0, 'Família vê a caução da sua obra');
select is((select count(*)::int from public.inspection_reports(pg_temp.v('project'))), 3, 'Família lê os 3 relatórios da fiscal');
select throws_ok($$ insert into public.inspections (project_id, stage_id, visit_due_at)
  values (pg_temp.v('project'), pg_temp.v('stage5'), now()) $$, '42501', null, 'Família não cria vistorias diretamente');
select throws_ok($$ insert into public.escrow_movements (project_id, type, amount_cents)
  values (pg_temp.v('project'), 'release', 100) $$, '42501', null, 'Ninguém escreve na caução diretamente');
select throws_ok($$ select public.request_inspection(pg_temp.v('stage5')) $$, 'build.err.notFound', 'Família não pede vistorias');
select is(pg_temp.affected($$ update public.project_stages set status = 'paid' $$), 0, 'Família não altera etapas');

select pg_temp.login_as('luis@demo.easyhouse.pt');
select is((select count(*)::int from public.projects), 0, 'Outra família não vê a obra da Ana');
select is((select count(*)::int from public.inspections), 0, 'Outra família não vê as vistorias da Ana');
select is((select count(*)::int from public.escrow_movements), 0, 'Outra família não vê a caução da Ana');
select is((select count(*)::int from public.inspection_reports(pg_temp.v('project'))), 0, 'Outra família não lê os relatórios');

select pg_temp.login_as('carla@demo.easyhouse.pt');
select is((select count(*)::int from public.projects), 0, 'Sem papel em Construir: não vê obras');
select is((select count(*)::int from public.project_stages), 0, 'Sem papel em Construir: não vê etapas');

select pg_temp.login_as('helena@demo.easyhouse.pt');
select is((select count(*)::int from public.projects), 1, 'Mediadora vê a obra das suas famílias');
select is((select count(*)::int from public.inspections), 4, 'Mediadora lê as vistorias das suas famílias');

select pg_temp.login_as('tania@demo.easyhouse.pt');
select is((select count(*)::int from public.projects), 0, 'Outro construtor não vê a obra');
select throws_ok($$ select public.request_inspection(pg_temp.v('stage5')) $$, 'build.err.notFound', 'Outro construtor não pede vistoria');

select pg_temp.login_as('pedro@demo.easyhouse.pt');
select is((select count(*)::int from public.projects), 0, 'Fiscal sem obra atribuída não vê a obra');
select throws_ok($$ select public.approve_stage(pg_temp.v('insp4'), '[true,true,true,true]', 'Ok') $$,
  'build.err.notFound', 'Fiscal não atribuída não aprova');
select ok(not public.can_upload_inspection_photo(pg_temp.v('project')::text, pg_temp.v('insp4')::text),
  'Fiscal não atribuída não envia fotos');

select pg_temp.login_as('paulo@demo.easyhouse.pt');
select is((select count(*)::int from public.projects), 1, 'Construtor vê a sua obra');
select throws_ok($$ select public.approve_stage(pg_temp.v('insp4'), '[true,true,true,true]', 'Ok') $$,
  'build.err.notFound', 'Construtor não aprova a própria etapa');
select throws_ok($$ select public.request_inspection((select stage_id from public.inspections where id = pg_temp.v('insp4'))) $$,
  'build.err.stageNotReady', 'Não se pede vistoria de uma etapa já em vistoria');
select throws_ok($$ select public.request_inspection(pg_temp.v('stage6')) $$,
  'build.err.stageNotReady', 'Não se pede vistoria de uma etapa por iniciar');

-- ---------------------------------------------------------------------------
-- Fluxo 4: fiscal aprova → etapa paga, caução, mensagem automática
-- ---------------------------------------------------------------------------
select pg_temp.login_as('sofia@demo.easyhouse.pt');
select is((select count(*)::int from public.projects), 1, 'Fiscal vê a obra atribuída');
select ok(public.can_upload_inspection_photo(pg_temp.v('project')::text, pg_temp.v('insp4')::text),
  'Fiscal atribuída envia fotos da vistoria aberta');
select throws_ok($$ select public.approve_stage(pg_temp.v('insp4'), '[true,true,false,true]', 'Ok') $$,
  'build.err.checklist', 'Aprovar exige a checklist toda');
select throws_ok($$ select public.approve_stage(pg_temp.v('insp4'), '[true,true,true]', 'Ok') $$,
  'build.err.invalid', 'Checklist com o número de pontos da etapa');
select throws_ok($$ select public.approve_stage(pg_temp.v('insp4'), '[true,true,true,true]', '  ') $$,
  'build.err.assessment', 'Aprovar exige parecer');
select throws_ok($$ select public.approve_stage(pg_temp.v('insp4'), '[true,true,true,true]', 'Ok', array['outra/obra/foto.jpg']) $$,
  'build.err.invalid', 'Fotos só da pasta da vistoria');
select is(public.approve_stage(pg_temp.v('insp4'), '[true,true,true,true]', 'Cobertura conforme.',
  array[pg_temp.v('project') || '/' || pg_temp.v('insp4') || '/foto1.jpg']), 1860000::bigint,
  'Aprovar a etapa 4 liberta 15 % de 124 000 €');
select throws_ok($$ select public.approve_stage(pg_temp.v('insp4'), '[true,true,true,true]', 'Ok') $$,
  'build.err.alreadyDecided', 'Uma vistoria só se decide uma vez');
select is((select status from public.project_stages where id = (select stage_id from public.inspections where id = pg_temp.v('insp4'))),
  'paid', 'Etapa 4 fica paga');
select is((select status from public.project_stages where id = pg_temp.v('stage5')), 'in_progress', 'Etapa 5 passa a em curso');
select is((select amount_cents from public.escrow_movements where inspection_id = pg_temp.v('insp4') and type = 'fee_success'),
  27900::bigint, 'Taxa de sucesso: 1,5 % da etapa (stageFees)');
select is((select amount_cents from public.escrow_movements where inspection_id = pg_temp.v('insp4') and type = 'release'),
  1832100::bigint, 'Construtor recebe a etapa menos a taxa');
select is((select amount_cents from public.escrow_movements where stage_id = pg_temp.v('stage5') and type = 'deposit'),
  1860000::bigint, 'Depósito simulado da etapa seguinte');
select is((select count(*)::int from public.escrow_movements where type like 'fee_mediation%'), 1,
  'Mediação: só a metade da adjudicação (a outra nas chaves)');

select pg_temp.login_as('ana@demo.easyhouse.pt');
select is((select body_params ->> 'stage' from public.family_messages where body_key = 'build.auto.stageApproved'),
  'roof_envelope', 'A família recebe a mensagem automática da etapa aprovada');
select is((select next_action_key from public.families where id = pg_temp.v('ana_fam')), 'build.next.followStage',
  'Próxima ação passa a acompanhar a etapa seguinte');

-- Pedir vistoria → correções → novo pedido
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select set_config('t.insp5', public.request_inspection(pg_temp.v('stage5'))::text, true);
select is((select status from public.project_stages where id = pg_temp.v('stage5')), 'inspection', 'Construtor pede a vistoria da etapa 5');
select pg_temp.login_as('sofia@demo.easyhouse.pt');
select lives_ok($$ select public.request_corrections(pg_temp.v('insp5'), '[true,false,true]', 'Falta testar a rede elétrica.') $$,
  'Fiscal pede correções');
select is((select status from public.project_stages where id = pg_temp.v('stage5')), 'corrections', 'Etapa 5 fica com correções pedidas');
select is((select count(*)::int from public.escrow_movements where stage_id = pg_temp.v('stage5') and type = 'release'), 0,
  'Correções não libertam pagamento');
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select lives_ok($$ select public.request_inspection(pg_temp.v('stage5')) $$, 'Depois das correções, o construtor volta a pedir');

select set_config('role', 'postgres', true);
select is((select count(*)::int from public.audit_log where entity = 'inspections' and entity_id = pg_temp.v('insp4')), 2,
  'Pedido e aprovação da vistoria ficam em audit_log');
select ok((select count(*) from public.audit_log where entity = 'escrow_movements') >= 3, 'Movimentos da caução ficam em audit_log');

-- ---------------------------------------------------------------------------
-- SOS Obra e casos de apoio
-- ---------------------------------------------------------------------------
select pg_temp.login_as('carla@demo.easyhouse.pt');
select throws_ok($$ select public.open_sos_case('Ajuda') $$, 'build.err.notFamily', 'Sem família: não abre SOS Obra');
select pg_temp.login_as('ana@demo.easyhouse.pt');
select matches(public.open_sos_case('A equipa não aparece em obra há uma semana.'), '^S-\d+$', 'Família abre SOS Obra');
select ok((select contact_due_at > now() and resolution_due_at = created_at + interval '48 hours' from public.support_cases),
  'SOS com prazo de contacto (4 h úteis) e mediação (48 h)');
select is(pg_temp.affected($$ update public.support_cases set status = 'resolved' $$), 0, 'Família não fecha o caso');
select pg_temp.login_as('helena@demo.easyhouse.pt');
select is((select count(*)::int from public.support_cases), 1, 'Mediadora vê o caso da sua família');
select is((select alert_key from public.families where id = pg_temp.v('ana_fam')), 'build.alert.sosOpen', 'SOS marca o alerta na carteira');
select pg_temp.login_as('luis@demo.easyhouse.pt');
select is((select count(*)::int from public.support_cases), 0, 'Outra família não vê o caso');
select pg_temp.login_as('joao@demo.easyhouse.pt');
select is(pg_temp.affected($$ update public.support_cases set status = 'resolved', resolved_at = now() where origin = 'sos' $$), 1, 'Admin de Construir gere casos');

-- ---------------------------------------------------------------------------
-- Fluxo 5: mediadora — mensagens, tarefas, fases e alertas
-- ---------------------------------------------------------------------------
select pg_temp.login_as('helena@demo.easyhouse.pt');
select lives_ok($$ select public.send_mediator_message(pg_temp.v('ana_fam'), 'Podemos falar amanhã às 10h?') $$, 'Mediadora responde à família');
select set_config('t.task', public.create_family_task(pg_temp.v('ana_fam'), 'Enviar fotografias do terreno', 'family', current_date + 7)::text, true);
select is(public.advance_family_stage(pg_temp.v('f4')), 1, 'Mediadora avança a fase');
select throws_ok($$ select public.advance_family_stage(pg_temp.v('ana_fam')) from generate_series(1, 2) $$,
  'build.err.lastPhase', 'Não passa da última fase');
select throws_ok($$ update public.families set mediator_id = null where id = pg_temp.v('f2') $$,
  'build.err.forbiddenField', 'Mediadora não muda a mediadora da família');

select pg_temp.login_as('rui@demo.easyhouse.pt');
select throws_ok($$ select public.send_mediator_message(pg_temp.v('ana_fam'), 'Olá') $$, 'build.err.notFound', 'Outra mediadora não escreve à família');
select throws_ok($$ select public.create_family_task(pg_temp.v('ana_fam'), 'X', 'family', null) $$, 'build.err.notFound', 'Outra mediadora não cria tarefas');
select throws_ok($$ select public.clear_family_alert(pg_temp.v('f2')) $$, 'build.err.notFound', 'Outra mediadora não trata alertas');

select pg_temp.login_as('ana@demo.easyhouse.pt');
select is((select count(*)::int from public.family_tasks where id = pg_temp.v('task') and owner = 'family' and not done), 1,
  'A tarefa da mediadora aparece nos Próximos passos da família');
select throws_ok($$ select public.send_mediator_message(pg_temp.v('ana_fam'), 'Olá') $$, 'build.err.notFound', 'Família não escreve como mediadora');
select public.mark_family_messages_read();
select is((select count(*)::int from public.family_messages where author_role <> 'family' and read_by_family_at is null), 0,
  'Família marca as mensagens como lidas');

select * from finish();
rollback;
