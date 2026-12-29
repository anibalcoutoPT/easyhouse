-- Trabalho (Parte 5, pgTAP): backoffice (verificação, revisão, denúncias, configuração, números, IEFP), tarefas
-- diárias e perfis mistos (quem tem CV e perfil profissional).
-- Correr com: pnpm supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(39);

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

create temp table ids as select id, email from auth.users where email like '%@demo.easyhouse.pt';
create temp table biz as select b.id, b.legal_name from public.business_profiles b;
create temp table state (k text primary key, v uuid);
grant select on ids, biz to authenticated;
grant all on state to authenticated;
create or replace function pg_temp.uid(p_email text) returns uuid language sql as $$ select id from ids where email = p_email $$;
create or replace function pg_temp.biz(p_name text) returns uuid language sql as $$ select id from biz where legal_name like p_name || '%' $$;
create or replace function pg_temp.s(p_k text) returns uuid language sql as $$ select v from state where k = p_k $$;
create or replace function pg_temp.all_ok() returns jsonb language sql as $$
  select '{"nif":true,"impic":true,"insurance":true}'::jsonb $$;

-- 1. Verificação: só admin de Construir / Direção; checklist completa para verificar; nota para rejeitar.
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select throws_ok($$ select public.work_verify_business(pg_temp.biz('Obras Rápidas'), 'verify', null, pg_temp.all_ok()) $$,
  'P0001', 'work.err.forbidden', 'Um construtor não verifica empresas');
select is((select count(*)::integer from public.business_profiles where id = pg_temp.biz('Obras Rápidas')), 0,
  'Nem lê o perfil de outra empresa');
select pg_temp.login_as('joao@demo.easyhouse.pt');
select throws_ok($$ select public.work_verify_business(pg_temp.biz('Obras Rápidas'), 'verify', null, '{"nif":true,"impic":true}'::jsonb) $$,
  'P0001', 'work.err.checklist', 'Verificar pede os três pontos confirmados');
select throws_ok($$ select public.work_verify_business(pg_temp.biz('Obras Rápidas'), 'reject', ' ', '{}'::jsonb) $$,
  'P0001', 'work.err.noteRequired', 'Rejeitar pede nota');
select lives_ok($$ select public.work_verify_business(pg_temp.biz('Obras Rápidas'), 'verify', 'IMPIC e apólice confirmados.', pg_temp.all_ok()) $$,
  'João verifica a Obras Rápidas');
select pg_temp.as_postgres();
select is((select verification_status from public.business_profiles where id = pg_temp.biz('Obras Rápidas')), 'verified', 'Fica verificada...');
select ok((select expires_at between now() + interval '6 months' - interval '1 day' and now() + interval '6 months' + interval '1 day'
           from public.business_profiles where id = pg_temp.biz('Obras Rápidas')), '...por verification_months (6) meses');
select ok(exists (select 1 from public.audit_log where action = 'work:verify_verify' and entity_id = pg_temp.biz('Obras Rápidas')),
  'Verificação em audit_log');
select ok(exists (select 1 from public.notifications where user_id = pg_temp.uid('rogerio@demo.easyhouse.pt') and kind = 'notif.workVerified'),
  'Rogério é avisado');
select pg_temp.login_as('rogerio@demo.easyhouse.pt');
select lives_ok($$ insert into public.job_offers (business_id, kind, concelho_id, start_date, contract_type, schedule,
    salary_min_cents, salary_max_cents, status)
  values (pg_temp.biz('Obras Rápidas'), 'employment', '1312', current_date + 7, 'permanent', 'full_time', 100000, 120000, 'published') $$,
  'Depois de verificada, a Obras Rápidas publica');

-- 2. Suspender pausa as ofertas.
select pg_temp.login_as('joao@demo.easyhouse.pt');
select lives_ok($$ select public.work_verify_business(pg_temp.biz('Obras Rápidas'), 'suspend', 'Apólice anulada pela seguradora.', '{}'::jsonb) $$,
  'João suspende');
select pg_temp.as_postgres();
select is((select count(*)::integer from public.job_offers where business_id = pg_temp.biz('Obras Rápidas') and status = 'published'), 0,
  'Ofertas da empresa suspensa ficam em pausa');

-- 3. Revisão de ofertas e denúncias.
select pg_temp.login_as('paulo@demo.easyhouse.pt');
with x as (
  insert into public.job_offers (business_id, kind, concelho_id, start_date, contract_type, schedule,
    salary_min_cents, salary_max_cents, notes, status)
  values (pg_temp.biz('Ribeiro'), 'employment', '1312', current_date + 7, 'permanent', 'full_time', 100000, 120000, 'Só portugueses.', 'published')
  returning id)
insert into state select 'review', id from x;
select throws_ok($$ select public.work_review_offer(pg_temp.s('review'), true, null) $$, 'P0001', 'work.err.forbidden',
  'O dono não se aprova a si mesmo');
select pg_temp.login_as('joao@demo.easyhouse.pt');
select throws_ok($$ select public.work_review_offer(pg_temp.s('review'), false, '') $$, 'P0001', 'work.err.noteRequired', 'Recusar pede motivo');
select lives_ok($$ select public.work_review_offer(pg_temp.s('review'), false, 'Discriminação por nacionalidade.') $$, 'João recusa a oferta');
select pg_temp.as_postgres();
select is((select status from public.job_offers where id = pg_temp.s('review')), 'rejected', 'Oferta recusada');
select ok(exists (select 1 from public.notifications where user_id = pg_temp.uid('paulo@demo.easyhouse.pt') and kind = 'notif.workOfferRejected'),
  'Paulo é avisado do motivo');

select pg_temp.login_as('andrei@demo.easyhouse.pt');
insert into state select 'reported', id from public.job_offers where business_id = pg_temp.biz('Ribeiro') and status = 'published' and kind = 'subcontract';
insert into public.reports (reporter_id, target_kind, target_id, reason)
  values (auth.uid(), 'offer', pg_temp.s('reported'), (select key from public.catalog_items where list_key = 'report_reasons' order by sort_order limit 1));
select pg_temp.login_as('joao@demo.easyhouse.pt');
select lives_ok($$ select public.work_handle_report((select id from public.reports where target_id = pg_temp.s('reported')), true) $$,
  'Denúncia procedente');
select is((select status from public.job_offers where id = pg_temp.s('reported')), 'paused', 'A oferta denunciada fica em pausa');

-- 4. Configuração: com motivo e registo; só vale para ofertas novas ou alteradas.
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select throws_ok($$ select public.work_set_setting('min_wage_monthly_cents', 95000, 'teste') $$, 'P0001', 'work.err.forbidden',
  'Só admin muda a configuração');
select pg_temp.login_as('joao@demo.easyhouse.pt');
select throws_ok($$ select public.work_set_setting('min_wage_monthly_cents', 95000, '') $$, 'P0001', 'work.err.noteRequired', 'Mudar pede motivo');
select lives_ok($$ select public.work_set_setting('min_wage_monthly_cents', 150000, 'Novo salário mínimo (teste).') $$, 'João muda o salário mínimo');
select pg_temp.as_postgres();
select ok(exists (select 1 from public.audit_log where action = 'settings:min_wage_monthly_cents' and after ->> 'reason' = 'Novo salário mínimo (teste).'),
  'Mudança em audit_log com o motivo');
select ok(exists (select 1 from public.job_offers where status = 'published' and kind = 'employment' and salary_min_cents = 145000),
  'Ofertas já publicadas não mudam');
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select throws_ok($$ insert into public.job_offers (business_id, kind, concelho_id, start_date, contract_type, schedule,
    salary_min_cents, salary_max_cents, status)
  values (pg_temp.biz('Ribeiro'), 'employment', '1312', current_date + 7, 'permanent', 'full_time', 100000, 120000, 'draft') $$,
  'P0001', 'work.err.belowMinWage', 'Ofertas novas já usam o novo mínimo');

-- 5. Números e IEFP (sem dados da pessoa contratada).
select pg_temp.login_as('joao@demo.easyhouse.pt');
select ok((select count(*) from public.work_admin_stats()) > 0, 'Números por distrito e ofício');
select pg_temp.as_postgres();
insert into public.job_responses (offer_id, worker_user_id, origin, status, hired_at, hired_confirmed_by_worker_at)
  select id, pg_temp.uid('andrei@demo.easyhouse.pt'), 'interest', 'hired', now(), now()
  from public.job_offers where business_id = pg_temp.biz('Ribeiro') and status = 'published' and kind = 'employment';
select pg_temp.login_as('joao@demo.easyhouse.pt');
select is((select count(*)::integer from public.work_iefp_placements(extract(year from now())::integer)), 1, 'IEFP: uma colocação confirmada');
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select throws_ok($$ select * from public.work_iefp_placements(2026) $$, 'P0001', 'work.err.forbidden', 'Só admin exporta para o IEFP');

-- 6. Perfis mistos: Miguel tem CV e perfil por conta própria; as suas ofertas nunca lhe aparecem como trabalhador.
select pg_temp.login_as('miguel@demo.easyhouse.pt');
with x as (
  insert into public.job_offers (business_id, kind, concelho_id, start_date, contract_type, schedule,
    salary_min_cents, salary_max_cents, status)
  values (pg_temp.biz('Miguel'), 'employment', '1306', current_date + 7, 'permanent', 'full_time', 160000, 170000, 'draft')
  returning id)
insert into state select 'miguel', id from x;
insert into public.job_offer_trades (offer_id, trade_id)
  select pg_temp.s('miguel'), id from public.catalog_items where list_key = 'trades' and key = 'electrician';
update public.job_offers set status = 'published' where id = pg_temp.s('miguel');
select is((select status from public.job_offers where id = pg_temp.s('miguel')), 'published', 'Miguel publica uma oferta de eletricista');
select is((select count(*)::integer from public.offers_for_me() where id = pg_temp.s('miguel')), 0,
  'A própria oferta não lhe aparece em "Ofertas para mim" (apesar de bater com o seu CV)');
select throws_ok($$ select public.work_express_interest(pg_temp.s('miguel')) $$, 'P0001', 'work.err.offerClosed',
  'Nem pode mostrar interesse na própria oferta');
-- A empresa só vê o CV pelas funções work_* (nome curto, ofícios, zona), nunca as tabelas nem a conta.
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select is((select count(*)::integer from public.worker_profiles where user_id <> auth.uid()), 0, 'Empresa não lê CVs diretamente');
select is((select count(*)::integer from public.profiles where id = pg_temp.uid('andrei@demo.easyhouse.pt')), 0,
  'Nem a conta (email, telefone) do trabalhador');

-- 7. Tarefas diárias.
select pg_temp.as_postgres();
update public.business_profiles set expires_at = now() - interval '1 day' where id = pg_temp.biz('Ribeiro');
update public.business_profiles set expires_at = now() + interval '10 days', expiry_warned_at = null where id = pg_temp.biz('Miguel');
update public.worker_profiles set last_active_at = now() - interval '25 months' where user_id = pg_temp.uid('bikash@demo.easyhouse.pt');
update public.job_offers set start_date = current_date - 61 where id = pg_temp.s('miguel');
select is(public.work_daily_maintenance() - 'cv_deleted',
  '{"expired":1,"expiry_warned":1,"cv_warned":1,"offers_closed":1}'::jsonb, 'Uma passagem: expira, avisa, avisa CV, fecha');
select ok((select verification_status = 'expired' from public.business_profiles where id = pg_temp.biz('Ribeiro'))
  and not exists (select 1 from public.job_offers where business_id = pg_temp.biz('Ribeiro') and status = 'published'),
  'Ribeiro expira e as ofertas ficam em pausa');
select ok(exists (select 1 from public.notifications where user_id = pg_temp.uid('miguel@demo.easyhouse.pt') and kind = 'notif.workVerificationExpiring')
  and (select status from public.job_offers where id = pg_temp.s('miguel')) = 'closed',
  'Miguel é avisado 30 dias antes; a oferta com início há mais de 60 dias fecha');
select is(public.work_daily_maintenance() ->> 'expiry_warned', '0', 'O aviso não se repete no dia seguinte');
update public.worker_profiles set cv_inactive_warned_at = now() - interval '31 days' where user_id = pg_temp.uid('bikash@demo.easyhouse.pt');
select is(public.work_daily_maintenance() ->> 'cv_deleted', '1', '30 dias depois do aviso, sem uso: CV apagado');
select ok(not exists (select 1 from public.worker_profiles where user_id = pg_temp.uid('bikash@demo.easyhouse.pt'))
  and exists (select 1 from public.profiles where id = pg_temp.uid('bikash@demo.easyhouse.pt'))
  and exists (select 1 from public.audit_log where action = 'work:cv_inactive_deleted' and entity_id = pg_temp.uid('bikash@demo.easyhouse.pt')),
  'Só os dados de trabalhador: a conta fica, com registo em audit_log');

select * from finish();
rollback;
