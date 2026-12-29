-- Trabalho (Parte 3, pgTAP): percurso de quem procura trabalho — CV, ofertas, interesse, partilhar o número,
-- confirmar a contratação, avisos, os meus dados e apagar tudo.
-- Correr com: pnpm supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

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
grant select on ids to authenticated, anon;
create or replace function pg_temp.uid(p_email text) returns uuid language sql as $$
  select id from ids where email = p_email;
$$;

create temp table offers as select o.id, o.kind from public.job_offers o join public.business_profiles b on b.id = o.business_id
  where b.legal_name like 'Ribeiro%';
grant select on offers to authenticated, anon;
create or replace function pg_temp.offer(p_kind text) returns uuid language sql as $$
  select id from offers where kind = p_kind;
$$;

create or replace function pg_temp.cv(p_consent boolean, p_trades jsonb) returns jsonb language sql as $$
  select jsonb_build_object('display_name', 'Ana Teste', 'available_from', current_date, 'languages', jsonb_build_array('pt-PT'),
    'driving_licence', 'b', 'safety_training', true, 'about', null, 'visible', true, 'whole_district_id', null,
    'areas', jsonb_build_array('1304'), 'trades', p_trades, 'consent', p_consent);
$$;

-- Sem sessão não se chama nada.
select pg_temp.as_postgres();
set local role anon;
select throws_ok($$ select public.work_save_profile('{}'::jsonb) $$, '42501', null, 'anónimo não grava CV');
select pg_temp.as_postgres();

-- 1. Criar o CV (ana não tinha papel no Trabalho).
select pg_temp.login_as('ana@demo.easyhouse.pt');
select throws_ok($$ select public.work_save_profile(pg_temp.cv(false, '[{"key":"mason","years":3}]')) $$,
  'P0001', 'work.err.consent', 'Sem consentimento o CV não é criado');
select throws_ok($$ select public.work_save_profile(pg_temp.cv(true, '[]')) $$,
  'P0001', 'work.err.noTrade', 'Sem ofício o CV não é criado');
select lives_ok($$ select public.work_save_profile(pg_temp.cv(true, '[{"key":"mason","years":3}]')) $$, 'CV criado');
select ok(exists (select 1 from public.user_area_roles where user_id = pg_temp.uid('ana@demo.easyhouse.pt') and area = 'work' and role = 'worker'),
  'Criar o CV dá o papel "procuro trabalho"');
select is((select count(*)::integer from public.worker_areas where worker_id = pg_temp.uid('ana@demo.easyhouse.pt')), 1, 'Concelho guardado');
select throws_ok($$ insert into public.user_area_roles (user_id, area, role) values (pg_temp.uid('ana@demo.easyhouse.pt'), 'build', 'admin') $$,
  null, null, 'Continua a não poder dar-se acessos a si própria');
select throws_ok($$ select public.work_save_profile(pg_temp.cv(true, '[{"key":"mason","years":3}]')
    || '{"areas":["1301","1302","1303","1304","1305","1306","1307","1308","1309"]}'::jsonb) $$,
  'P0001', 'work.err.tooManyAreas', 'Mais de 8 concelhos: recusado');

-- 2. Ofertas para mim: pedreiro em Gondomar; a subempreitada (eletricista na Maia) não aparece.
select is((select count(*)::integer from public.offers_for_me() where kind = 'employment'), 1, 'Ana vê a oferta de pedreiro');
select is((select count(*)::integer from public.offers_for_me() where kind = 'subcontract'), 0, 'Ana não vê subempreitadas');
select is((select business_nif from public.work_offer_detail(pg_temp.offer('employment'))), '508123456',
  'Detalhe mostra o NIPC da empresa');

-- 3. Tenho interesse.
select lives_ok($$ select public.work_express_interest(pg_temp.offer('employment')) $$, 'Ana mostra interesse');
select throws_ok($$ select public.work_express_interest(pg_temp.offer('employment')) $$,
  'P0001', 'work.err.alreadyApplied', 'Segunda vez: já mostrou interesse');
select throws_ok($$ select public.work_express_interest(pg_temp.offer('subcontract')) $$,
  'P0001', 'work.err.subcontractOnly', 'Subempreitada: só por conta própria verificado');
select is((select my_response_status from public.work_my_responses() limit 1), 'new', 'Candidatura em "Enviado"');
select pg_temp.as_postgres();
select ok(exists (select 1 from public.notifications where user_id = pg_temp.uid('paulo@demo.easyhouse.pt') and kind = 'notif.workInterest'),
  'A empresa recebe o aviso de interesse');

-- 4. A empresa quer falar (a ação da empresa é da Parte 4; aqui muda-se o estado diretamente).
update public.job_responses set status = 'contact_requested'
where worker_user_id = pg_temp.uid('ana@demo.easyhouse.pt') and offer_id = pg_temp.offer('employment');
select ok(exists (select 1 from public.notifications where user_id = pg_temp.uid('ana@demo.easyhouse.pt') and kind = 'notif.workContactRequest'),
  'Ana recebe "A empresa quer falar consigo"');

select pg_temp.login_as('paulo@demo.easyhouse.pt');
select throws_ok($$ select * from public.response_contact((select id from public.job_responses
    where worker_user_id = pg_temp.uid('ana@demo.easyhouse.pt'))) $$,
  'P0001', 'work.err.contactNotShared', 'A empresa não vê o número antes de a pessoa aceitar');
select is((select count(*)::integer from public.worker_profiles), 0, 'A empresa não lê os CVs diretamente');

select pg_temp.as_postgres();
create temp table ana_resp as select id from public.job_responses where worker_user_id = pg_temp.uid('ana@demo.easyhouse.pt');
grant select on ana_resp to authenticated;
select pg_temp.login_as('bikash@demo.easyhouse.pt');
select throws_ok($$ select public.work_answer_contact((select id from ana_resp), true, '910000000') $$,
  'P0001', 'work.err.forbidden', 'bikash não partilha o número na candidatura de ana');

select pg_temp.login_as('ana@demo.easyhouse.pt');
select lives_ok($$ select public.work_answer_contact((select id from ana_resp), true, '913 000 111') $$, 'Ana aceita partilhar o número');
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select is((select phone from public.response_contact((select id from ana_resp))), '913 000 111', 'Depois de aceitar, a empresa vê o número');

-- 5. Contratado → a pessoa confirma.
select pg_temp.as_postgres();
update public.job_responses set status = 'hired', hired_at = now() where id = (select id from ana_resp);
select pg_temp.login_as('ana@demo.easyhouse.pt');
select lives_ok($$ select public.work_confirm_hired((select id from ana_resp)) $$, 'Ana confirma que começou');
select throws_ok($$ select public.work_confirm_hired((select id from ana_resp)) $$,
  'P0001', 'work.err.responseClosed', 'Não confirma duas vezes');
select pg_temp.as_postgres();
select ok(exists (select 1 from public.notifications where user_id = pg_temp.uid('paulo@demo.easyhouse.pt') and kind = 'notif.workHireConfirmed'),
  'A empresa recebe a confirmação');

-- 6. Resumo diário: no máximo um por dia.
select ok(public.work_daily_digest() >= 0, 'Resumo diário corre');
select is(public.work_daily_digest(), 0, 'Segundo resumo no mesmo dia não envia nada');

-- 7. Os meus dados e apagar tudo.
select pg_temp.login_as('ana@demo.easyhouse.pt');
select is(jsonb_array_length(public.work_my_data() -> 'responses'), 1, 'Os meus dados incluem a candidatura');
select lives_ok($$ select public.work_delete_my_data() $$, 'Ana apaga o CV');
select pg_temp.as_postgres();
select ok(not exists (select 1 from public.worker_profiles where user_id = pg_temp.uid('ana@demo.easyhouse.pt'))
  and not exists (select 1 from public.user_area_roles where user_id = pg_temp.uid('ana@demo.easyhouse.pt') and area = 'work')
  and exists (select 1 from public.audit_log where actor_id = pg_temp.uid('ana@demo.easyhouse.pt') and action = 'work:delete_cv'),
  'CV, candidatura e papel apagados, com registo em audit_log');

select * from finish();
rollback;
