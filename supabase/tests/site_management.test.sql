-- Gestão da obra e Plano Pro (pgTAP): privacidade dos custos, papel Equipa de obra, partilha com a família,
-- trabalhos a mais, backoffice "Obras", is_builder_pro e limites do Gratuito.
-- Correr com: pnpm supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(116);

create or replace function pg_temp.login_uid(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
create or replace function pg_temp.login_as(p_email text) returns void language plpgsql as $$
declare v uuid;
begin
  perform set_config('role', 'postgres', true);
  select id into v from auth.users where email = p_email;
  perform pg_temp.login_uid(v);
end $$;
create or replace function pg_temp.login_crew(p_name text) returns void language plpgsql as $$
declare v uuid;
begin
  perform set_config('role', 'postgres', true);
  select user_id into v from public.crew_members where name = p_name;
  perform pg_temp.login_uid(v);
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
create or replace function pg_temp.as_postgres() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end $$;

select set_config('t.project', (select id::text from public.projects where escrow_ref = 'ESC-2026-0412'), true);
select set_config('t.work', (select id::text from public.site_works where project_id = pg_temp.v('project')), true);
select set_config('t.ext_work', (select w.id::text from public.site_works w join public.external_projects e on e.id = w.external_project_id
                                 where e.name like 'Remodelação%'), true);
select set_config('t.c1', (select id::text from public.builders where code = 'c1'), true);
select set_config('t.c7', (select id::text from public.builders where code = 'c7'), true);
select set_config('t.c2', (select id::text from public.builders where code = 'c2'), true);
select set_config('t.nuno_work', (select w.id::text from public.site_works w where w.builder_id = pg_temp.v('c7') order by w.created_at limit 1), true);
select set_config('t.co', (select id::text from public.change_orders where description = 'Tomadas extra na cozinha'), true);

-- ---------------------------------------------------------------------------
-- Papel e limites de configuração
-- ---------------------------------------------------------------------------
select ok(not ('site_worker' = any (public.area_roles('build'))), 'Equipa de obra não se atribui no backoffice (só pelo construtor)');
select is((select count(*)::int from public.user_area_roles where role = 'site_worker'), 2, 'Rui e Tiago têm o papel site_worker');

-- ---------------------------------------------------------------------------
-- Custos: só o construtor
-- ---------------------------------------------------------------------------
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select ok((select count(*) from public.expenses where work_id = pg_temp.v('work')) > 0, 'Construtor vê as despesas da sua obra');
select is((select count(*)::int from public.cost_plan_lines), 40, 'Construtor vê o plano de custos das suas 2 obras');
select is((select count(*)::int from public.work_money(pg_temp.v('work'))), 1, 'Construtor vê Recebido/Gasto/Falta receber');
select is((select count(*)::int from public.work_budget_vs_actual(pg_temp.v('work'))), 20, 'Construtor vê orçamentado vs real (20 capítulos)');
select is((select count(*)::int from public.crew_rates), 2, 'Construtor vê o custo/hora da sua equipa');
select is((select count(*)::int from public.my_works()), 2, 'Construtor vê as suas 2 obras (EasyHouse e externa)');
select is((select light from public.my_works() where work_id = pg_temp.v('work')), 'yellow', 'Semáforo amarelo: 3 dias de atraso');
select is((select worst_chapter_key from public.my_works() where work_id = pg_temp.v('work')), 'foundations', 'Alerta: fundações acima do previsto');

select lives_ok($$ insert into public.expenses (work_id, chapter_key, total_cents, supplier, status)
                   values (pg_temp.v('work'), 'roof', 12300, 'Teste', 'confirmed') $$, 'Construtor regista uma despesa');

select pg_temp.login_as('ana@demo.easyhouse.pt');
select is((select count(*)::int from public.expenses), 0, 'Família não vê despesas');
select is((select count(*)::int from public.cost_plan_lines), 0, 'Família não vê o plano de custos');
select is((select count(*)::int from public.work_money(pg_temp.v('work'))), 0, 'Família não vê os números internos');
select is((select count(*)::int from public.work_budget_vs_actual(pg_temp.v('work'))), 0, 'Família não vê orçamentado vs real');
select is((select count(*)::int from public.crew_rates), 0, 'Família não vê custos da equipa');
select is((select count(*)::int from public.time_entries), 0, 'Família não vê presenças');
select is((select count(*)::int from public.site_entries), 0, 'Família não vê as entradas internas da obra');
select is((select count(*)::int from public.my_works()), 0, 'Família não tem lista de obras do construtor');

select pg_temp.login_as('helena@demo.easyhouse.pt');
select is((select count(*)::int from public.expenses), 0, 'Mediadora não vê despesas');
select is((select count(*)::int from public.work_money(pg_temp.v('work'))), 0, 'Mediadora não vê os números internos');

select pg_temp.login_as('sofia@demo.easyhouse.pt');
select is((select count(*)::int from public.expenses), 0, 'Fiscal não vê despesas');

select pg_temp.login_as('joao@demo.easyhouse.pt');
select is((select count(*)::int from public.expenses), 0, 'Admin de Construir não vê despesas');
select is((select count(*)::int from public.cost_plan_lines), 0, 'Admin de Construir não vê o plano de custos');
select is((select count(*)::int from public.work_money(pg_temp.v('work'))), 0, 'Admin de Construir não vê Recebido/Gasto');
select is((select count(*)::int from public.external_projects), 0, 'Admin de Construir não vê obras externas');
select is((select count(*)::int from public.site_diary), 0, 'Admin de Construir não lê o diário');

select pg_temp.login_as('ines@demo.easyhouse.pt');
select is((select count(*)::int from public.expenses), 0, 'Direção não vê despesas');
select is((select count(*)::int from public.crew_rates), 0, 'Direção não vê custos da equipa');

select pg_temp.login_as('nuno@demo.easyhouse.pt');
select is((select count(*)::int from public.expenses where work_id = pg_temp.v('work')), 0, 'Outro construtor não vê as despesas da obra');
select is((select count(*)::int from public.crew_members), 0, 'Outro construtor não vê a equipa da Ribeiro & Filhos');
select is((select count(*)::int from public.work_money(pg_temp.v('work'))), 0, 'Outro construtor não vê os números da obra');

-- ---------------------------------------------------------------------------
-- Equipa de obra
-- ---------------------------------------------------------------------------
select pg_temp.login_crew('Tiago Marques');
select is((select count(*)::int from public.crew_today()), 1, 'Tiago vê a obra a que está associado');
select is((select title from public.crew_today()), 'T3 LSF ECO, 128 m²', 'A obra de hoje mostra o título (sem a família)');
select is((select count(*)::int from public.projects), 0, 'Equipa não lê a obra da Casa Garantida (valor, família)');
select is((select count(*)::int from public.families), 0, 'Equipa não vê dados da família');
select is((select count(*)::int from public.expenses), 0, 'Equipa não vê despesas');
select is((select count(*)::int from public.cost_plan_lines), 0, 'Equipa não vê o plano de custos');
select is((select count(*)::int from public.crew_rates), 0, 'Equipa não vê o custo/hora (nem o seu)');
select is((select count(*)::int from public.escrow_movements), 0, 'Equipa não vê a caução');
select is((select count(*)::int from public.change_orders), 0, 'Equipa não vê trabalhos a mais (valores)');
select is((select count(*)::int from public.site_diary), 0, 'Equipa não lê o diário');
select is((select count(*)::int from public.work_money(pg_temp.v('work'))), 0, 'Equipa não vê Recebido/Gasto');
select is((select count(*)::int from public.crew_members), 1, 'Equipa vê só a sua ficha');
select is((select count(*)::int from public.site_works), 1, 'Equipa vê só a obra associada');
select is((select count(*)::int from public.site_entries), 1, 'Tiago vê só as entradas que enviou');

select lives_ok($$ insert into public.site_entries (work_id, kind, body) values (pg_temp.v('work'), 'missing_material', 'Faltam parafusos') $$,
  'Tiago pede material na sua obra');
select throws_ok($$ insert into public.site_entries (work_id, kind, body) values (pg_temp.v('nuno_work'), 'problem', 'x') $$,
  '42501', null, 'Tiago não escreve noutra obra');
select throws_ok($$ insert into public.site_entries (work_id, kind, body) values (pg_temp.v('ext_work'), 'photo', 'x') $$,
  '42501', null, 'Tiago não escreve numa obra a que não está associado');
select is(pg_temp.affected($$ update public.site_entries set status = 'resolved' $$), 0, 'Equipa não muda o estado das entradas');
select throws_ok($$ insert into public.expenses (work_id, chapter_key, total_cents) values (pg_temp.v('work'), 'roof', 100) $$,
  '42501', null, 'Equipa não regista despesas');
select lives_ok($$ select public.crew_clock(pg_temp.v('work'), 'in', now(), '00000000-0000-0000-0000-0000000000a1') $$, 'Tiago: Cheguei');
select lives_ok($$ select public.crew_clock(pg_temp.v('work'), 'in', now(), '00000000-0000-0000-0000-0000000000a1') $$,
  'Cheguei reenviado pela fila sem rede não duplica');
select is((select count(*)::int from public.time_entries where day = current_date), 1, 'Uma só presença aberta hoje');
select lives_ok($$ select public.crew_clock(pg_temp.v('work'), 'out', now(), '00000000-0000-0000-0000-0000000000a2') $$, 'Tiago: Saí');
select throws_ok($$ select public.crew_clock(pg_temp.v('nuno_work'), 'in', now(), null) $$, 'site.err.notFound', 'Tiago não marca presença noutra obra');

select pg_temp.login_as('paulo@demo.easyhouse.pt');
select is((select count(*)::int from public.notifications where kind = 'notif.siteMissingMaterial' and read_at is null), 2,
  'Construtor recebe o aviso de falta de material');
select pg_temp.login_as('ana@demo.easyhouse.pt');
select throws_ok($$ select public.crew_clock(pg_temp.v('work'), 'in', now(), null) $$, 'site.err.notFound', 'Família não marca presenças');
select is((select count(*)::int from public.crew_today()), 0, 'Família não tem "obra de hoje" da equipa');

-- ---------------------------------------------------------------------------
-- Diário e fotos partilhadas
-- ---------------------------------------------------------------------------
select is((select count(*)::int from public.site_diary), 2, 'Família lê o diário partilhado');
select is((select count(*)::int from public.site_diary_photos), 2, 'Família vê só as fotos partilhadas');
select ok(public.is_shared_work_photo(pg_temp.v('work') || '/demo-cobertura.png'), 'Foto partilhada visível à família');
select ok(not public.is_shared_work_photo(pg_temp.v('work') || '/demo-janela.png'), 'Foto não partilhada escondida da família');
select ok(not public.is_work_manager_folder(pg_temp.v('work')::text), 'Família não abre a pasta das faturas');
select pg_temp.login_as('helena@demo.easyhouse.pt');
select is((select count(*)::int from public.site_diary), 2, 'Mediadora lê o diário partilhado');
select pg_temp.login_as('sofia@demo.easyhouse.pt');
select is((select count(*)::int from public.site_diary), 2, 'Fiscal da obra lê o diário partilhado');

-- ---------------------------------------------------------------------------
-- Trabalhos a mais
-- ---------------------------------------------------------------------------
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select lives_ok($$ insert into public.change_orders (work_id, description, amount_cents, extra_days)
                   values (pg_temp.v('work'), 'Rascunho: rodapé em madeira', 20000, 1) $$, 'Construtor cria trabalho a mais em rascunho');
select throws_ok($$ insert into public.change_orders (work_id, description, amount_cents) values (pg_temp.v('ext_work'), 'x', 100) $$,
  'site.err.changeOrderExternal', 'Trabalhos a mais só nas obras da Casa Garantida');
select throws_ok($$ select public.decide_change_order(pg_temp.v('co'), 'approved') $$, 'site.err.notFound', 'Construtor não aprova o próprio trabalho a mais');
select pg_temp.login_as('ana@demo.easyhouse.pt');
select is((select count(*)::int from public.change_orders), 1, 'Família vê o enviado e não o rascunho');
select pg_temp.login_as('helena@demo.easyhouse.pt');
select is((select count(*)::int from public.change_orders), 1, 'Mediadora vê o trabalho a mais enviado');
select throws_ok($$ select public.decide_change_order(pg_temp.v('co'), 'approved') $$, 'site.err.notFound', 'Mediadora não aprova pela família');
select pg_temp.login_as('joao@demo.easyhouse.pt');
select is((select count(*)::int from public.change_orders), 0, 'Admin não lê trabalhos a mais linha a linha');

select pg_temp.login_as('ana@demo.easyhouse.pt');
select lives_ok($$ select public.decide_change_order(pg_temp.v('co'), 'approved') $$, 'Família aprova o trabalho a mais');
select pg_temp.as_postgres();
select is((select contract_value_cents from public.projects where id = pg_temp.v('project')), 12448000::bigint, 'Contrato sobe 480 €');
select is((select due_on from public.projects where id = pg_temp.v('project')), current_date + 122, 'Prazo da Casa Garantida +2 dias');
select is((select budget_cents from public.cost_plan_lines where work_id = pg_temp.v('work') and chapter_key = 'electrical'),
  round(12400000 * 0.05)::bigint + 48000, 'Plano de custos da eletricidade sobe 480 €');
select ok(exists (select 1 from public.audit_log where action = 'change_order_applied' and entity_id = pg_temp.v('project')),
  'Aprovação fica em audit_log');
select ok(exists (select 1 from public.notifications n join public.profiles p on p.id = n.user_id
                  where p.email = 'paulo@demo.easyhouse.pt' and n.kind = 'notif.changeOrderApproved'), 'Construtor é avisado da aprovação');
select is((select sum(public.stage_gross_cents(s.id)) from public.project_stages s where s.project_id = pg_temp.v('project') and s.status <> 'paid'),
  (select contract_value_cents - (select sum(amount_cents) from public.escrow_movements where project_id = pg_temp.v('project') and type in ('release', 'fee_success'))
   from public.projects where id = pg_temp.v('project'))::numeric,
  'O valor a mais é repartido pelas etapas por pagar');

-- ---------------------------------------------------------------------------
-- Backoffice "Obras"
-- ---------------------------------------------------------------------------
select pg_temp.login_as('joao@demo.easyhouse.pt');
select is((select count(*)::int from public.admin_works_health()), 3, 'Admin vê todas as obras EasyHouse');
select ok(not exists (select 1 from public.admin_works_health() where project_id is null), 'Obras externas não aparecem no backoffice');
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select is((select count(*)::int from public.admin_works_health()), 0, 'Construtor não usa o painel do backoffice');

-- ---------------------------------------------------------------------------
-- Plano Pro
-- ---------------------------------------------------------------------------
select ok(public.is_builder_pro(pg_temp.v('c1')), 'Ribeiro & Filhos em teste Pro');
select ok(not public.is_builder_pro(pg_temp.v('c7')), 'Porto Steel Homes em Gratuito');
select is((select count(*)::int from public.builder_subscriptions), 1, 'Construtor vê a sua subscrição');
select throws_ok($$ update public.builder_subscriptions set status = 'active' $$, '42501', null, 'Construtor não muda a subscrição sozinho');
select throws_ok($$ select public.set_builder_subscription(pg_temp.v('c1'), 'active') $$, '42501', null,
  'Construtor não chama a função de subscrição (só o servidor)');

select pg_temp.as_postgres();
update public.builder_subscriptions set trial_ends_at = now() - interval '1 day' where builder_id = pg_temp.v('c1');
select ok(not public.is_builder_pro(pg_temp.v('c1')), 'Teste acabado: deixa de ser Pro');
select public.set_builder_subscription(pg_temp.v('c1'), 'past_due');
select ok(public.is_builder_pro(pg_temp.v('c1')), 'Pagamento em atraso: continua Pro enquanto o Stripe tenta');
select ok(exists (select 1 from public.notifications n join public.profiles p on p.id = n.user_id
                  where p.email = 'paulo@demo.easyhouse.pt' and n.kind = 'notif.proPaymentFailed'), 'Construtor é avisado do pagamento falhado');
select public.set_builder_subscription(pg_temp.v('c1'), 'canceled', null, null, now() + interval '5 days');
select ok(public.is_builder_pro(pg_temp.v('c1')), 'Cancelada: Pro até ao fim do período pago');
select throws_ok($$ select public.set_builder_subscription(pg_temp.v('c1'), 'trial') $$, 'plan.err.trialUsed', 'O teste de 30 dias só se usa uma vez');

select pg_temp.login_as('ines@demo.easyhouse.pt');
select is((select count(*)::int from public.builder_subscriptions), 1, 'Direção vê as subscrições');
select is((select pro_canceled from public.pro_subscriptions_summary()), 1, 'Direção vê o resumo do Plano Pro');
select pg_temp.login_as('joao@demo.easyhouse.pt');
select is((select count(*)::int from public.builder_subscriptions), 0, 'Admin de Construir não vê subscrições');
select is((select pro_canceled from public.pro_subscriptions_summary()), 0, 'Admin de Construir não vê a receita Pro');

-- Gratuito: obras externas, 3.ª obra e 4.ª pessoa.
select pg_temp.login_as('nuno@demo.easyhouse.pt');
select throws_ok($$ select public.create_external_project('X', null, null, null, 100000, null, null, '[{"name":"A","pct":100}]') $$,
  'plan.err.proOnly', 'Gratuito não cria obras externas');
select throws_ok($$ insert into public.external_projects (builder_id, name, contract_value_cents, created_by)
                    values (pg_temp.v('c7'), 'X', 100, auth.uid()) $$, '42501', null, 'Gratuito não contorna pela tabela');
select pg_temp.as_postgres();
insert into public.projects (family_id, builder_id, title, municipality, district, contract_value_cents, mediation_fee_pct, success_fee_pct)
select f.id, pg_temp.v('c7'), 'Terceira obra', 'Porto', 'Porto', 9000000, 2, 1.5 from public.families f where f.name = 'Pedro Antunes';
select set_config('t.third', (select w.id::text from public.site_works w join public.projects p on p.id = w.project_id where p.title = 'Terceira obra'), true);
select pg_temp.login_as('nuno@demo.easyhouse.pt');
select ok(not public.is_work_writable(pg_temp.v('third')), 'Gratuito: a 3.ª obra ativa fica só em leitura');
select ok(public.is_work_writable(pg_temp.v('nuno_work')), 'Gratuito: as 2 primeiras obras continuam editáveis');
select throws_ok($$ insert into public.expenses (work_id, chapter_key, total_cents) values (pg_temp.v('third'), 'roof', 100) $$,
  '42501', null, 'Gratuito: não regista despesas na 3.ª obra');
select pg_temp.as_postgres();
select public.set_builder_subscription(pg_temp.v('c7'), 'trial');
select pg_temp.login_as('nuno@demo.easyhouse.pt');
select ok(public.is_work_writable(pg_temp.v('third')), 'Em Pro a 3.ª obra volta a ser editável (nada se perdeu)');
select pg_temp.as_postgres();
update public.builder_subscriptions set status = 'canceled', ends_at = now() - interval '1 second' where builder_id = pg_temp.v('c7');

-- Equipa: 3 pessoas no Gratuito.
do $$
declare i int; v uuid;
begin
  for i in 1..3 loop
    v := gen_random_uuid();
    insert into auth.users (id, email, aud, role) values (v, 'w-' || v || '@equipa.easyhouse.invalid', 'authenticated', 'authenticated');
    insert into public.crew_members (builder_id, user_id, name) values (current_setting('t.c7')::uuid, v, 'Pessoa ' || i);
  end loop;
end $$;
select throws_ok($$ with u as (insert into auth.users (id, email, aud, role)
                    values (gen_random_uuid(), 'w-x@equipa.easyhouse.invalid', 'authenticated', 'authenticated') returning id)
                    insert into public.crew_members (builder_id, user_id, name) select pg_temp.v('c7'), id, 'Quarta' from u $$,
  'plan.err.limitCrew', 'Gratuito: no máximo 3 pessoas na equipa');

-- my_party_works: só quem faz parte da obra; nunca o construtor, a equipa ou a administração.
select pg_temp.login_as('ana@demo.easyhouse.pt');
select is((select count(*)::int from public.my_party_works()), 1, 'Família vê a sua obra em my_party_works');
select ok(not exists (select 1 from information_schema.routines r join information_schema.parameters p on p.specific_name = r.specific_name where r.routine_name = 'my_party_works' and p.parameter_name ~ 'cents|spent|deviation'), '…sem nenhuma coluna de valores internos');
select pg_temp.login_as('helena@demo.easyhouse.pt');
select ok((select count(*) from public.my_party_works()) >= 1, 'A mediadora vê as obras das suas famílias');
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select is((select count(*)::int from public.my_party_works()), 0, 'O construtor não usa my_party_works');
select pg_temp.login_crew('Tiago Marques');
select is((select count(*)::int from public.my_party_works()), 0, 'A equipa não vê dados da família');
select pg_temp.login_as('joao@demo.easyhouse.pt');
select is((select count(*)::int from public.my_party_works()), 0, 'A administração só vê indicadores (admin_works_health)');
select pg_temp.as_postgres();

-- Push: configuração privada, trigger de envio e tarefas agendadas.
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select throws_ok($$ select * from private.push_config $$, '42501', null, 'Ninguém lê o segredo do envio push');
select pg_temp.as_postgres();
select has_trigger('public', 'notifications', 'notifications_push', 'Cada aviso novo acorda o remetente push');
select is((select count(*)::int from cron.job where jobname in ('push-flush', 'change-orders-stale')), 2, 'Envio de 5 em 5 min e alerta diário à mediadora agendados');
select ok(not has_function_privilege('authenticated', 'public.remind_stale_change_orders()', 'execute'), 'Só o servidor corre o alerta dos 3 dias');

-- Stripe repete "trialing": aceite enquanto a subscrição está em teste, sem recomeçar os dias.
select pg_temp.as_postgres();
update public.builder_subscriptions set status = 'trial', trial_used = true, ends_at = null, trial_ends_at = now() + interval '10 days'
  where builder_id = pg_temp.v('c7');
select lives_ok($q$ select public.set_builder_subscription(pg_temp.v('c7'), 'trial') $q$, 'O mesmo estado de teste vindo outra vez do Stripe é aceite');
select ok((select trial_ends_at < now() + interval '11 days' from public.builder_subscriptions where builder_id = pg_temp.v('c7')), '…sem recomeçar os dias de teste');

select * from finish();
rollback;
