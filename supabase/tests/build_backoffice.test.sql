-- Testes do backoffice de Construir (pgTAP): Verificação, Validação ECO, Casos de apoio, Moderação e Receita.
-- Quem pode decidir, quem é bloqueado, regras de cada decisão e registo em audit_log / email_outbox.
-- Correr com: pnpm supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(70);

create or replace function pg_temp.login_as(p_email text) returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims',
    json_build_object('sub', (select id from auth.users where email = p_email), 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

create or replace function pg_temp.as_postgres() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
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
select set_config('t.joao', (select id::text from public.profiles where email = 'joao@demo.easyhouse.pt'), true);
select set_config('t.ines', (select id::text from public.profiles where email = 'ines@demo.easyhouse.pt'), true);
select set_config('t.paulo', (select id::text from public.profiles where email = 'paulo@demo.easyhouse.pt'), true);
select set_config('t.c1', (select id::text from public.builders where code = 'c1'), true);
select set_config('t.c4', (select id::text from public.builders where code = 'c4'), true);
select set_config('t.c5', (select id::text from public.builders where code = 'c5'), true);
select set_config('t.c6', (select id::text from public.builders where code = 'c6'), true);
select set_config('t.c8', (select id::text from public.builders where code = 'c8'), true);
select set_config('t.e214', (select id::text from public.eco_offers where ref = 'E-214'), true);
select set_config('t.s88', (select id::text from public.support_cases where ref = 'S-88'), true);
select set_config('t.d7', (select id::text from public.review_reports where ref = 'D-7'), true);
select set_config('t.rev_d7', (select review_id::text from public.review_reports where ref = 'D-7'), true);
select set_config('t.rev_c1', (select id::text from public.builder_reviews where builder_id = pg_temp.v('c1') order by created_at limit 1), true);
select set_config('t.project', (select id::text from public.projects where escrow_ref = 'ESC-2026-0412'), true);
select set_config('t.insp4', (select i.id::text from public.inspections i join public.project_stages s on s.id = i.stage_id
                              where s.project_id = pg_temp.v('project') and s.ord = 4), true);
-- Uma empresa pendente do próprio João (para a regra "não decide a própria empresa") e uma oferta ECO da c6
insert into public.builders (code, trading_name, municipality, district, price_min_m2_cents, price_max_m2_cents, status)
values ('c9', 'Faria Obras', 'Leiria', 'Leiria', 100000, 130000, 'pending');
select set_config('t.c9', (select id::text from public.builders where code = 'c9'), true);
insert into public.builder_members (builder_id, user_id) values (pg_temp.v('c9'), pg_temp.v('joao'));
insert into public.eco_offers (builder_id, solution, typologies, price_m2_cents) values (pg_temp.v('c6'), 'lsf', 'T2', 1200000);
select set_config('t.e_c6', (select id::text from public.eco_offers where builder_id = pg_temp.v('c6')), true);

-- ---------------------------------------------------------------------------
-- Verificação de construtores
-- ---------------------------------------------------------------------------
select pg_temp.login_as('ana@demo.easyhouse.pt');
select is((select count(*)::int from public.builders where id = pg_temp.v('c8')), 0, 'Família não vê construtores pendentes');
select throws_ok($$ select public.verify_builder(pg_temp.v('c8'), array['impic_licence','liability_insurance','nif_matches','verification_call']) $$,
  'admin.err.forbidden', 'Família não aprova construtores');
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select throws_ok($$ select public.verify_builder(pg_temp.v('c8'), array['impic_licence','liability_insurance','nif_matches','verification_call']) $$,
  'admin.err.forbidden', 'Construtor não aprova construtores');
select throws_ok($$ update public.builders set verified_at = now() where id = pg_temp.v('c1') $$,
  'build.err.forbiddenField', 'Construtor não mexe nos dados da verificação');
select pg_temp.login_as('sofia@demo.easyhouse.pt');
select throws_ok($$ select public.reject_builder(pg_temp.v('c8')) $$, 'admin.err.forbidden', 'Fiscal não rejeita construtores');
select pg_temp.login_as('marta@demo.easyhouse.pt');
select throws_ok($$ select public.verify_builder(pg_temp.v('c8'), array['impic_licence','liability_insurance','nif_matches','verification_call']) $$,
  'admin.err.forbidden', 'Admin de Serviços não aprova construtores');
set local role anon;
select throws_ok($$ select public.verify_builder(pg_temp.v('c8'), '{}') $$, '42501', null, 'Anónimo não chama a função');

select pg_temp.login_as('joao@demo.easyhouse.pt');
select is((select count(*)::int from public.builders where status = 'pending'), 2, 'João vê a fila de verificação (c8 e c9)');
select throws_ok($$ select public.verify_builder(pg_temp.v('c8'), array['impic_licence','liability_insurance','nif_matches']) $$,
  'admin.err.checklist', 'Aprovar sem a chamada de verificação é recusado');
select throws_ok($$ select public.verify_builder(pg_temp.v('c9'), array['impic_licence','liability_insurance','nif_matches','verification_call']) $$,
  'admin.err.self', 'Admin não aprova a própria empresa');
select throws_ok($$ select public.reject_builder(pg_temp.v('c9')) $$, 'admin.err.self', 'Admin não rejeita a própria empresa');
select lives_ok($$ select public.verify_builder(pg_temp.v('c8'), array['impic_licence','liability_insurance','nif_matches','verification_call']) $$,
  'João aprova e publica a Construções Vale do Tejo');
select results_eq(
  $$ select status, verified_by, reliability_score, verification_checks from public.builders where id = pg_temp.v('c8') $$,
  $$ values ('active'::text, pg_temp.v('joao'), 60, array['impic_licence','liability_insurance','nif_matches','verification_call']) $$,
  'Fica ativa, com quem verificou, os pontos confirmados e fiabilidade inicial de 60');
select is((select count(*)::int from public.builder_documents where builder_id = pg_temp.v('c8') and verification_status = 'valid'), 2,
  'Alvará e seguro ficam validados');
select throws_ok($$ select public.verify_builder(pg_temp.v('c8'), array['impic_licence','liability_insurance','nif_matches','verification_call']) $$,
  'admin.err.decided', 'Um construtor só se aprova uma vez');
select throws_ok($$ select public.reject_builder(pg_temp.v('c8')) $$, 'admin.err.decided', 'Não se rejeita um construtor já publicado');
select throws_ok($$ select public.verify_builder(gen_random_uuid(), '{}') $$, 'admin.err.notFound', 'Construtor inexistente');

select pg_temp.login_as('ana@demo.easyhouse.pt');
select is((select count(*)::int from public.builders where id = pg_temp.v('c8')), 1, 'Depois de publicado, a família vê-o');

-- Direção rejeita a empresa do João (avisado por email); fica fora da lista das famílias
select pg_temp.login_as('ines@demo.easyhouse.pt');
select lives_ok($$ select public.reject_builder(pg_temp.v('c9'), 'Alvará caducado no IMPIC.') $$, 'Direção rejeita um construtor');
select results_eq($$ select status, rejection_reason from public.builders where id = pg_temp.v('c9') $$,
  $$ values ('rejected'::text, 'Alvará caducado no IMPIC.'::text) $$, 'Rejeitado com o motivo');

select pg_temp.as_postgres();
select is((select count(*)::int from public.email_outbox where template = 'builder_rejected' and user_id = pg_temp.v('joao')), 1,
  'Rejeitar avisa por email');
select is((select count(*)::int from public.audit_log where entity = 'builders' and entity_id = pg_temp.v('c8')
           and action = 'status:active' and actor_id = pg_temp.v('joao')), 1, 'Aprovação do construtor em audit_log, com o João');
select is((select count(*)::int from public.audit_log where entity = 'builders' and entity_id = pg_temp.v('c9')
           and action = 'status:rejected' and actor_id = pg_temp.v('ines')), 1, 'Rejeição do construtor em audit_log');

-- ---------------------------------------------------------------------------
-- Validação ECO
-- ---------------------------------------------------------------------------
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select throws_ok($$ select public.decide_eco_offer(pg_temp.v('e214'), 'eco') $$, 'admin.err.forbidden', 'Construtor não atribui ECO');
select pg_temp.login_as('marta@demo.easyhouse.pt');
select throws_ok($$ select public.decide_eco_offer(pg_temp.v('e214'), 'eco') $$, 'admin.err.forbidden', 'Admin de Serviços não atribui ECO');
select pg_temp.login_as('joao@demo.easyhouse.pt');
select is((select count(*)::int from public.eco_offers where status = 'pending'), 2, 'João vê as ofertas por validar');
select throws_ok($$ select public.decide_eco_offer(pg_temp.v('e214'), 'eco_verified') $$, 'admin.err.invalid', 'Só ECO, ECO+ ou rejeitar');
select lives_ok($$ select public.decide_eco_offer(pg_temp.v('e214'), 'eco_plus') $$, 'João atribui ECO+ à E-214');
select results_eq($$ select status, level, decided_by from public.eco_offers where id = pg_temp.v('e214') $$,
  $$ values ('approved'::text, 'eco_plus'::text, pg_temp.v('joao')) $$, 'Oferta aprovada com o nível e quem decidiu');
select ok((select is_eco from public.builders where id = pg_temp.v('c5')), 'Casa Passiva Alentejo passa a ter selo ECO');
select throws_ok($$ select public.decide_eco_offer(pg_temp.v('e214'), 'eco') $$, 'admin.err.decided', 'Uma oferta só se decide uma vez');
select lives_ok($$ select public.decide_eco_offer(pg_temp.v('e_c6'), 'reject', 'Sem pré-certificado energético.') $$, 'João rejeita uma oferta');
select results_eq($$ select status, rejection_reason from public.eco_offers where id = pg_temp.v('e_c6') $$,
  $$ values ('rejected'::text, 'Sem pré-certificado energético.'::text) $$, 'Oferta rejeitada com o motivo');
select ok(not (select is_eco from public.builders where id = pg_temp.v('c6')), 'Rejeitar não dá selo ECO');

select pg_temp.login_as('ana@demo.easyhouse.pt');
select is((select level from public.eco_offers where id = pg_temp.v('e214')), 'eco_plus', 'Família vê a oferta ECO+ aprovada');

select pg_temp.as_postgres();
select is((select count(*)::int from public.audit_log where entity = 'eco_offers' and entity_id = pg_temp.v('e214')
           and action = 'status:approved' and actor_id = pg_temp.v('joao')), 1, 'Atribuição ECO em audit_log');
select is((select count(*)::int from public.email_outbox where template in ('eco_approved', 'eco_rejected')), 0,
  'Sem membros ligados às empresas, não há emails ECO');

-- ---------------------------------------------------------------------------
-- Casos de apoio
-- ---------------------------------------------------------------------------
select pg_temp.login_as('marta@demo.easyhouse.pt');
select is((select count(*)::int from public.support_cases where id = pg_temp.v('s88')), 0, 'Admin de Serviços não vê casos de Construir');
select throws_ok($$ select public.resolve_support_case(pg_temp.v('s88')) $$, 'admin.err.forbidden', 'Admin de Serviços não resolve casos de Construir');
select pg_temp.login_as('carla@demo.easyhouse.pt');
select throws_ok($$ select public.resolve_support_case(pg_temp.v('s88')) $$, 'admin.err.forbidden', 'Quem abriu o caso não o marca resolvido');
select pg_temp.login_as('joao@demo.easyhouse.pt');
select lives_ok($$ select public.resolve_support_case(pg_temp.v('s88')) $$, 'João marca o S-88 resolvido');
select results_eq($$ select status, resolved_by from public.support_cases where id = pg_temp.v('s88') $$,
  $$ values ('resolved'::text, pg_temp.v('joao')) $$, 'Caso resolvido, com quem resolveu');
select throws_ok($$ select public.resolve_support_case(pg_temp.v('s88')) $$, 'admin.err.decided', 'Um caso só se resolve uma vez');
select pg_temp.as_postgres();
select is((select count(*)::int from public.audit_log where entity = 'support_cases' and entity_id = pg_temp.v('s88')
           and action = 'status:resolved' and actor_id = pg_temp.v('joao')), 1, 'Resolução do caso em audit_log');

-- ---------------------------------------------------------------------------
-- Moderação
-- ---------------------------------------------------------------------------
select pg_temp.login_as('ana@demo.easyhouse.pt');
select is((select count(*)::int from public.review_reports), 0, 'Família não vê denúncias');
select throws_ok($$ select public.decide_review_report(pg_temp.v('d7'), 'remove') $$, 'admin.err.forbidden', 'Família não modera');
select throws_ok($$ select public.report_builder_review(pg_temp.v('rev_c1'), 'Não conheço.') $$, 'build.err.notFound',
  'Família não denuncia avaliações');
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select throws_ok($$ select public.decide_review_report(pg_temp.v('d7'), 'remove') $$, 'admin.err.forbidden', 'Construtor não modera');
select throws_ok($$ select public.report_builder_review(pg_temp.v('rev_d7'), 'Não é minha.') $$, 'build.err.notFound',
  'Construtor só denuncia avaliações suas');
select throws_ok($$ select public.report_builder_review(pg_temp.v('rev_c1'), '   ') $$, 'build.err.reportReason', 'Denúncia exige motivo');
select matches(public.report_builder_review(pg_temp.v('rev_c1'), 'Este cliente não fez obra connosco.'), '^D-\d+$',
  'Paulo denuncia uma avaliação da Ribeiro & Filhos');
select throws_ok($$ select public.report_builder_review(pg_temp.v('rev_c1'), 'Outra vez.') $$, 'build.err.alreadyReported',
  'Só uma denúncia aberta por avaliação');
select is((select count(*)::int from public.review_reports), 1, 'Construtor vê só as suas denúncias');

select pg_temp.login_as('joao@demo.easyhouse.pt');
select is((select count(*)::int from public.review_reports where status = 'open'), 2, 'João vê as denúncias abertas');
select throws_ok($$ select public.decide_review_report(pg_temp.v('d7'), 'apagar') $$, 'admin.err.invalid', 'Só manter ou remover');
select lives_ok($$ select public.decide_review_report(pg_temp.v('d7'), 'remove') $$, 'João remove a avaliação denunciada (D-7)');
select results_eq(
  $$ select r.status, v.status from public.review_reports r join public.builder_reviews v on v.id = r.review_id where r.id = pg_temp.v('d7') $$,
  $$ values ('removed'::text, 'hidden'::text) $$, 'Denúncia removida e avaliação escondida');
select results_eq($$ select reviews_count, rating from public.builders where id = pg_temp.v('c4') $$,
  $$ values (60, 4.2::numeric(2,1)) $$, 'Atlântico Obras: menos uma avaliação e nota recalculada');
select throws_ok($$ select public.decide_review_report(pg_temp.v('d7'), 'keep') $$, 'admin.err.decided', 'Uma denúncia só se decide uma vez');
select lives_ok($$ select public.decide_review_report((select id from public.review_reports where review_id = pg_temp.v('rev_c1')), 'keep') $$,
  'João mantém a avaliação da Ribeiro & Filhos');
select is((select status from public.builder_reviews where id = pg_temp.v('rev_c1')), 'published', 'Manter deixa a avaliação publicada');

select pg_temp.login_as('ana@demo.easyhouse.pt');
select is((select count(*)::int from public.builder_reviews where id = pg_temp.v('rev_d7')), 0, 'Família já não vê a avaliação removida');

select pg_temp.as_postgres();
select is((select count(*)::int from public.audit_log where entity = 'review_reports' and action in ('status:removed', 'status:kept')
           and actor_id = pg_temp.v('joao')), 2, 'Decisões de moderação em audit_log');
select is((select count(*)::int from public.audit_log where entity = 'builder_reviews' and entity_id = pg_temp.v('rev_d7')
           and action = 'status:hidden'), 1, 'Avaliação escondida em audit_log');

-- ---------------------------------------------------------------------------
-- Receita Construir: hipóteses só da Direção; a receita sobe quando a fiscal aprova uma etapa
-- ---------------------------------------------------------------------------
select pg_temp.login_as('joao@demo.easyhouse.pt');
select is(pg_temp.affected($$ update public.settings set value = '{"worksPerYear":1,"avgWorkValueCents":1,"mediators":1}'
                              where key = 'build_revenue' $$), 0, 'Admin de Construir não altera as hipóteses da receita');
select is((select count(*)::int from public.audit_log), 0, 'Admin de Construir não lê audit_log');
select pg_temp.login_as('ines@demo.easyhouse.pt');
select is(pg_temp.affected($$ update public.settings set value = '{"worksPerYear":150,"avgWorkValueCents":15000000,"mediators":5}'
                              where key = 'build_revenue' $$), 1, 'Direção altera as hipóteses');
select ok(exists (select 1 from public.audit_log where action = 'update:build_revenue' and actor_id = pg_temp.v('ines')),
  'Alteração das hipóteses em audit_log');

select set_config('t.fees_before', (select coalesce(sum(amount_cents), 0)::text from public.escrow_movements
  where project_id = pg_temp.v('project') and type in ('fee_success', 'fee_mediation_award', 'fee_mediation_handover')), true);
select pg_temp.login_as('sofia@demo.easyhouse.pt');
select is(public.approve_stage(pg_temp.v('insp4'), '[true,true,true,true]', 'Cobertura conforme.'), 1860000::bigint,
  'Sofia aprova a etapa 4');
select pg_temp.login_as('ines@demo.easyhouse.pt');
select is((select sum(amount_cents)::bigint from public.escrow_movements
           where project_id = pg_temp.v('project') and type in ('fee_success', 'fee_mediation_award', 'fee_mediation_handover'))
          - current_setting('t.fees_before')::bigint, 27900::bigint,
  'Receita faturada sobe 1,5 % da etapa (279 €) e a Direção vê-a');

select * from finish();
rollback;
