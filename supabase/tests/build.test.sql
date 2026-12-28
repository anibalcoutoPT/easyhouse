-- Testes de acesso de Construir (pgTAP), linha a linha da matriz de docs/02-acessos.md:
-- para cada recurso, um acesso permitido, um bloqueio e o isolamento entre utilizadores com o mesmo papel.
-- Correr com: pnpm supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(87);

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

-- Linhas afetadas por um UPDATE/DELETE (0 = o RLS escondeu a linha).
create or replace function pg_temp.affected(p_sql text) returns integer language plpgsql as $$
declare n integer;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end $$;

-- Os 20 capítulos, todos a 1 000 €: arranjos exteriores não incluído, renováveis opcional.
create or replace function pg_temp.lines(p_drop integer default 0, p_bad_state boolean default false) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object(
    'chapter_key', key,
    'state', case when p_bad_state and sort = 1 then 'maybe'
                  when key = 'landscaping' then 'excluded' when key = 'renewables' then 'optional' else 'included' end,
    'amount_cents', 100000))
  from public.quote_chapters where sort <= 20 - p_drop;
$$;

-- Dados de apoio (como postgres). Para o isolamento:
--  * Tânia passa a construtora da Norte Modular (c3);
--  * Luís passa a família da "Família Moreira" (f2).
select set_config('t.c1', (select id::text from public.builders where code = 'c1'), true);
select set_config('t.c2', (select id::text from public.builders where code = 'c2'), true);
select set_config('t.c3', (select id::text from public.builders where code = 'c3'), true);
select set_config('t.c8', (select id::text from public.builders where code = 'c8'), true);
select set_config('t.ana_fam', (select id::text from public.families where name = 'Ana e Rui Costa'), true);
select set_config('t.p1042', (select id::text from public.quote_requests where ref = 'P-1042'), true);
select set_config('t.mediator_task', (select id::text from public.family_tasks where owner = 'mediator' limit 1), true);
select set_config('t.family_task', (select id::text from public.family_tasks where owner = 'family' and not done), true);
select set_config('t.doc_pending', (select id::text from public.family_documents where type_key = 'technical_sheet'), true);
insert into public.user_area_roles (user_id, area, role)
  select id, 'build', 'builder' from public.profiles where email = 'tania@demo.easyhouse.pt';
insert into public.builder_members (builder_id, user_id)
  select b.id, p.id from public.builders b, public.profiles p where b.code = 'c3' and p.email = 'tania@demo.easyhouse.pt';
insert into public.user_area_roles (user_id, area, role)
  select id, 'build', 'family' from public.profiles where email = 'luis@demo.easyhouse.pt';
insert into public.family_members (family_id, user_id)
  select f.id, p.id from public.families f, public.profiles p where f.name = 'Família Moreira' and p.email = 'luis@demo.easyhouse.pt';

-- ---------------------------------------------------------------------------
-- Catálogos e construtores
-- ---------------------------------------------------------------------------
select pg_temp.login_as('ana@demo.easyhouse.pt');
select is((select count(*)::int from public.quote_chapters), 20, 'Orçamento normalizado: 20 capítulos fixos');
select is((select count(*)::int from public.build_solutions), 5, 'Simulador: 5 soluções (SOL)');
select is((select count(*)::int from public.builders), 7, 'Família vê só os construtores ativos');
select is((select count(*)::int from public.builder_documents), 0, 'Família não vê documentos dos construtores');
select is((select count(*)::int from public.portfolio_works), 14, 'Família vê o portefólio dos ativos');
select is(pg_temp.affected($$ update public.builders set team_size = 1 $$), 0, 'Família não altera construtores');

select pg_temp.login_as('carla@demo.easyhouse.pt');
select is((select count(*)::int from public.builders), 0, 'Sem papel em Construir: não vê construtores');
select is((select count(*)::int from public.eco_offers), 0, 'Sem papel em Construir: não vê ofertas ECO');

select pg_temp.login_as('sofia@demo.easyhouse.pt');
select is((select count(*)::int from public.builders), 7, 'Fiscal lê os construtores ativos');
select is((select count(*)::int from public.quote_requests), 0, 'Fiscal não vê pedidos de orçamento');

select pg_temp.login_as('paulo@demo.easyhouse.pt');
select is(pg_temp.affected($$ update public.builders set next_start_date = current_date + 60, ongoing_works = 4,
  team_size = 15, price_min_m2_cents = 96000, price_max_m2_cents = 126000 where code = 'c1' $$), 1,
  'Construtor atualiza disponibilidade e preços do seu perfil');
select throws_ok($$ update public.builders set rating = 5 where code = 'c1' $$,
  'build.err.forbiddenField', 'Construtor não altera a sua avaliação');
select throws_ok($$ update public.builders set next_start_date = current_date - 1 where code = 'c1' $$,
  'build.err.pastDate', 'Próximo início não pode ser no passado');
select throws_ok($$ update public.builders set price_max_m2_cents = 90000 where code = 'c1' $$,
  '23514', null, 'Mínimo tem de ser menor que o máximo');
select is(pg_temp.affected($$ update public.builders set team_size = 99 where code = 'c2' $$), 0,
  'Construtor não altera o perfil de outro');
select is((select count(*)::int from public.builder_documents), 2, 'Construtor vê só os seus documentos');

select pg_temp.login_as('joao@demo.easyhouse.pt');
select is((select count(*)::int from public.builders), 8, 'Admin de Construir vê todos, incluindo os em verificação');

-- ---------------------------------------------------------------------------
-- Ofertas ECO
-- ---------------------------------------------------------------------------
select pg_temp.login_as('ana@demo.easyhouse.pt');
select is((select count(*)::int from public.eco_offers), 1, 'Família lê só as ofertas ECO aprovadas');
select is(pg_temp.affected($$ update public.eco_offers set status = 'approved' $$), 0, 'Família não valida ofertas ECO');

select pg_temp.login_as('paulo@demo.easyhouse.pt');
select is((select count(*)::int from public.eco_offers), 1, 'Construtor vê as suas ofertas ECO');
select throws_ok($$ select public.submit_eco_offer('lsf', 'T3 e T4', 109000, true, false, true) $$,
  'build.err.ecoRequirements', 'Oferta ECO exige os 3 requisitos');
select throws_ok($$ select public.submit_eco_offer('wood', 'T3', 90000, true, true, true) $$,
  'build.err.solution', 'Oferta ECO só nas soluções do construtor');
select set_config('t.eco_ref', (select public.submit_eco_offer('lsf', 'T3 e T4', 109000, true, true, true) ->> 'ref'), true);
select matches(current_setting('t.eco_ref'), '^E-[0-9]+$', 'Construtor submete oferta ECO');
select is((select status from public.eco_offers where ref = current_setting('t.eco_ref')), 'pending', 'Oferta nova fica em validação');
select throws_ok($$ insert into public.eco_offers (builder_id, solution, typologies, price_m2_cents, status, level)
  values (pg_temp.v('c1'), 'lsf', 'T2', 100000, 'approved', 'eco_verified') $$,
  '42501', null, 'Construtor não insere ofertas aprovadas diretamente');
select is(pg_temp.affected($$ update public.eco_offers set status = 'approved' where ref = 'E-215' $$), 0,
  'Construtor não aprova as suas ofertas');

-- ---------------------------------------------------------------------------
-- Família: tarefas, mensagens, marcações, documentos
-- ---------------------------------------------------------------------------
select pg_temp.login_as('ana@demo.easyhouse.pt');
select is((select count(*)::int from public.families), 1, 'Família vê só a sua família');
select is((select count(*)::int from public.family_tasks), 4, 'Família vê as suas tarefas');
select lives_ok($$ select public.set_family_task_done(pg_temp.v('family_task'), true) $$, 'Família marca a sua tarefa como feita');
select throws_ok($$ select public.set_family_task_done(pg_temp.v('mediator_task'), true) $$,
  'build.err.forbiddenField', 'Família não fecha tarefas da mediadora');
select throws_ok($$ insert into public.family_tasks (family_id, title, owner) values (pg_temp.v('ana_fam'), 'x', 'family') $$,
  '42501', null, 'Família não cria tarefas diretamente');
select is((select count(*)::int from public.family_messages), 2, 'Família vê a conversa com a mediadora');
select lives_ok($$ select public.send_family_message('Helena, recebemos o orçamento P-1042. Podemos revê-lo juntos?') $$,
  'Família escreve à mediadora');
select throws_ok($$ insert into public.family_messages (family_id, author_role, body) values (pg_temp.v('ana_fam'), 'mediator', 'falso') $$,
  '42501', null, 'Família não se faz passar pela mediadora');
select lives_ok($$ select public.book_mediator_call(now() + interval '2 days', 'Escolha dos acabamentos') $$,
  'Família marca chamada com a mediadora');
select throws_ok($$ select public.book_mediator_call(now() - interval '1 day', 'Ontem') $$,
  'build.err.pastDate', 'Chamada não pode ser no passado');
select is((select count(*)::int from public.family_documents), 8, 'Família vê os seus documentos');
select throws_ok($$ select public.attach_family_document('technical_sheet', 'outra-familia/ficha.pdf', 'ficha.pdf') $$,
  'build.err.invalid', 'Documento só na pasta da própria família');
select lives_ok($$ select public.attach_family_document('technical_sheet', pg_temp.v('ana_fam') || '/ficha.pdf', 'ficha.pdf') $$,
  'Família envia documento para a sua pasta');
select is((select status from public.family_documents where id = pg_temp.v('doc_pending')), 'sent', 'Documento enviado fica "Enviado"');
select is(pg_temp.affected($$ update public.family_documents set status = 'validated' $$), 0, 'Família não valida documentos');
select lives_ok($$ insert into storage.objects (bucket_id, name) values ('documentos-familia', pg_temp.v('ana_fam') || '/ficha.pdf') $$,
  'Storage: família carrega na sua pasta');

select pg_temp.login_as('luis@demo.easyhouse.pt');
select is((select count(*)::int from public.families), 1, 'Outra família vê só a sua');
select is((select count(*)::int from public.family_tasks) + (select count(*)::int from public.family_messages)
  + (select count(*)::int from public.family_documents), 0, 'Outra família não vê tarefas, mensagens nem documentos da Ana');
select is((select count(*)::int from storage.objects where bucket_id = 'documentos-familia'), 0, 'Storage: outra família não lê os documentos da Ana');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('documentos-familia', pg_temp.v('ana_fam') || '/intruso.pdf') $$,
  '42501', null, 'Storage: outra família não escreve na pasta da Ana');

select pg_temp.login_as('helena@demo.easyhouse.pt');
select is((select count(*)::int from public.families), 4, 'Mediadora vê as suas famílias');
select is((select count(*)::int from public.family_messages where body like 'Helena, recebemos o orçamento%'), 1,
  'Mediadora recebe a mensagem da família');
select is((select count(*)::int from public.appointments), 4, 'Mediadora vê a chamada marcada pela família');
select lives_ok($$ insert into public.family_tasks (family_id, title, owner, due_date)
  values (pg_temp.v('ana_fam'), 'Enviar fotografias do terreno', 'family', current_date + 7) $$, 'Mediadora cria tarefa para a família');
select is(pg_temp.affected($$ update public.family_documents set status = 'validated' where id = pg_temp.v('doc_pending') $$), 1,
  'Mediadora valida documento');
select is((select count(*)::int from storage.objects where bucket_id = 'documentos-familia'), 1, 'Storage: mediadora lê o documento da família');

select pg_temp.login_as('paulo@demo.easyhouse.pt');
select is((select count(*)::int from public.families) + (select count(*)::int from public.family_messages), 0,
  'Construtor não vê famílias nem mensagens');

-- ---------------------------------------------------------------------------
-- Obra Casa Garantida (só leitura nesta etapa)
-- ---------------------------------------------------------------------------
select pg_temp.login_as('ana@demo.easyhouse.pt');
select is((select count(*)::int from public.project_stages), 7, 'Família vê as 7 etapas da sua obra');
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select is((select count(*)::int from public.projects), 1, 'Construtor vê as suas obras');
select pg_temp.login_as('tania@demo.easyhouse.pt');
select is((select count(*)::int from public.projects), 0, 'Outro construtor não vê a obra');

-- ---------------------------------------------------------------------------
-- Pedidos de orçamento e orçamentos normalizados
-- ---------------------------------------------------------------------------
select pg_temp.login_as('ana@demo.easyhouse.pt');
select set_config('t.new_req', (select public.create_build_quote_request(pg_temp.v('c1'), 't2', 110, 'lsf', 10000000, 13000000) ->> 'id'), true);
select matches((select ref from public.quote_requests where id = pg_temp.v('new_req')), '^P-1[0-9]{3,}$', 'Família pede orçamento (referência P-…)');
select is((select district from public.quote_requests where id = pg_temp.v('new_req')), 'Leiria', 'Distrito vem do construtor, não do browser');
select throws_ok($$ select public.create_build_quote_request(pg_temp.v('c8'), 't2', 110, 'traditional', 10000000, 13000000) $$,
  'build.err.builderUnavailable', 'Não se pede orçamento a construtor em verificação');
select throws_ok($$ select public.create_build_quote_request(pg_temp.v('c1'), 't2', 110, 'wood', 10000000, 13000000) $$,
  'build.err.solution', 'Só nas soluções do construtor');
select throws_ok($$ select public.create_build_quote_request(pg_temp.v('c1'), 't2', 10, 'lsf', 10000000, 13000000) $$,
  'build.err.area', 'Área entre 20 e 400 m²');
select throws_ok($$ insert into public.quote_requests (family_id, builder_id, typology, area_m2, solution, district, budget_min_cents, budget_max_cents)
  values (pg_temp.v('ana_fam'), pg_temp.v('c1'), 't2', 100, 'lsf', 'Leiria', 1, 2) $$,
  '42501', null, 'Família não insere pedidos diretamente');

select pg_temp.login_as('carla@demo.easyhouse.pt');
select throws_ok($$ select public.create_build_quote_request(pg_temp.v('c1'), 't2', 110, 'lsf', 10000000, 13000000) $$,
  'build.err.notFamily', 'Sem papel Família não pede orçamentos de obra');

select pg_temp.login_as('tania@demo.easyhouse.pt');
select is((select count(*)::int from public.quote_requests), 1, 'Construtor vê só os pedidos dirigidos a si');
select throws_ok($$ select public.submit_build_quote(pg_temp.v('new_req'), 22, pg_temp.lines()) $$,
  'build.err.notFound', 'Construtor não orçamenta pedidos de outro');

select pg_temp.login_as('luis@demo.easyhouse.pt');
select is((select count(*)::int from public.quote_requests), 0, 'Outra família não vê os pedidos da Ana');

select pg_temp.login_as('paulo@demo.easyhouse.pt');
select is((select count(*)::int from public.quote_requests), 2, 'Construtor vê os pedidos dirigidos a si');
select throws_ok($$ select public.submit_build_quote(pg_temp.v('new_req'), 22, pg_temp.lines(1)) $$,
  'build.err.chapters', 'Orçamento tem de ter os 20 capítulos');
select throws_ok($$ select public.submit_build_quote(pg_temp.v('new_req'), 22, pg_temp.lines(0, true)) $$,
  'build.err.chapters', 'Todos os capítulos classificados');
select lives_ok($$ select public.submit_build_quote(pg_temp.v('new_req'), 22, pg_temp.lines()) $$, 'Construtor envia orçamento normalizado');
select is((select total_turnkey_cents from public.quotes where quote_request_id = pg_temp.v('new_req')), 1800000::bigint,
  'Total chave na mão calculado no servidor (só capítulos incluídos)');
select throws_ok($$ select public.submit_build_quote(pg_temp.v('new_req'), 22, pg_temp.lines()) $$,
  'build.err.transition', 'Não se orçamenta duas vezes');
select throws_ok($$ select public.accept_build_quote(pg_temp.v('new_req')) $$,
  'build.err.notFound', 'Construtor não aceita o seu próprio orçamento');

select pg_temp.login_as('ana@demo.easyhouse.pt');
select is((select status from public.quote_requests where id = pg_temp.v('new_req')), 'quoted', 'Família vê o orçamento recebido');
select is((select count(*)::int from public.quote_lines l join public.quotes q on q.id = l.quote_id
  where q.quote_request_id = pg_temp.v('new_req')), 20, 'Família vê os 20 capítulos');

select pg_temp.login_as('tania@demo.easyhouse.pt');
select is((select count(*)::int from public.quotes), 1, 'Outro construtor não vê o orçamento da Ribeiro & Filhos');

select pg_temp.login_as('luis@demo.easyhouse.pt');
select throws_ok($$ select public.accept_build_quote(pg_temp.v('new_req')) $$, 'build.err.notFound', 'Outra família não aceita');

select pg_temp.login_as('helena@demo.easyhouse.pt');
select is((select count(*)::int from public.quote_requests), 3, 'Mediadora vê os pedidos das suas famílias');

select pg_temp.login_as('ana@demo.easyhouse.pt');
select lives_ok($$ select public.accept_build_quote(pg_temp.v('new_req')) $$, 'Família aceita o orçamento');

-- ---------------------------------------------------------------------------
-- Avaliações
-- ---------------------------------------------------------------------------
select lives_ok($$ insert into public.builder_reviews (builder_id, quote_request_id, author_label, scores, body)
  values (pg_temp.v('c2'), pg_temp.v('new_req'), 'Falso', '{"quality":5,"schedule":4,"price":5,"communication":4}', 'Obra bem executada.') $$, 'Família avalia o construtor do orçamento aceite');
select is((select builder_id from public.builder_reviews where quote_request_id = pg_temp.v('new_req')), pg_temp.v('c1'),
  'Avaliação fica no construtor do pedido, não no que o browser envia');
select throws_ok($$ insert into public.builder_reviews (builder_id, quote_request_id, author_label, scores)
  values (pg_temp.v('c3'), pg_temp.v('p1042'), 'x', '{"quality":5,"schedule":5,"price":5,"communication":5}') $$, 'build.err.reviewNotAllowed', 'Só avalia orçamentos aceites');

select pg_temp.login_as('paulo@demo.easyhouse.pt');
select is((select reviews_count from public.builders where code = 'c1'), 39, 'Média e número de avaliações atualizados');
select is(pg_temp.affected($$ update public.builder_reviews set reply = 'Obrigado!' where quote_request_id = pg_temp.v('new_req') $$), 1,
  'Construtor responde à avaliação');
select throws_ok($$ update public.builder_reviews set scores = '{"quality":1,"schedule":1,"price":1,"communication":1}' where quote_request_id = pg_temp.v('new_req') $$,
  'build.err.forbiddenField', 'Construtor só responde, não altera a avaliação');

-- ---------------------------------------------------------------------------
-- Auditoria e Direção
-- ---------------------------------------------------------------------------
select pg_temp.login_as('ines@demo.easyhouse.pt');
select is((select count(*)::int from public.quote_requests), 3, 'Direção lê todos os pedidos');
select set_config('role', 'postgres', true);
select is((select count(*)::int from public.audit_log where entity = 'quote_requests' and entity_id = pg_temp.v('new_req')), 3,
  'Pedido, orçamento recebido e aceitação ficam em audit_log');

select * from finish();
rollback;
