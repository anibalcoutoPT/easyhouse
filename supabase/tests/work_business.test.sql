-- Trabalho (Parte 4, pgTAP): Recrutar — verificação antes de publicar, plano (grátis 1 oferta, Pro 10 + procurar
-- pessoas), Quero falar → contacto → Contratado → confirmação → Juntar à equipa da obra, convites (limite diário).
-- Correr com: pnpm supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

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
create temp table biz as select b.id, b.legal_name, b.user_id from public.business_profiles b;
create temp table offers as select o.id, o.kind from public.job_offers o join public.business_profiles b on b.id = o.business_id
  where b.legal_name like 'Ribeiro%';
create temp table state (k text primary key, v uuid);
grant select on ids, biz, offers to authenticated;
grant all on state to authenticated;

create or replace function pg_temp.uid(p_email text) returns uuid language sql as $$ select id from ids where email = p_email $$;
create or replace function pg_temp.biz(p_name text) returns uuid language sql as $$ select id from biz where legal_name like p_name || '%' $$;
create or replace function pg_temp.offer(p_kind text) returns uuid language sql as $$ select id from offers where kind = p_kind $$;
create or replace function pg_temp.s(p_k text) returns uuid language sql as $$ select v from state where k = p_k $$;

-- 1. "Obras Rápidas" (em verificação) não publica.
select pg_temp.login_as('rogerio@demo.easyhouse.pt');
select throws_ok($$ insert into public.job_offers (business_id, kind, concelho_id, start_date, contract_type, schedule,
    salary_min_cents, salary_max_cents, status)
  values (pg_temp.biz('Obras Rápidas'), 'employment', '1312', current_date + 7, 'permanent', 'full_time', 100000, 120000, 'published') $$,
  'P0001', 'work.err.cannotPublish', 'Obras Rápidas não publica antes de ser verificada');
select lives_ok($$ insert into public.job_offers (business_id, kind, concelho_id, start_date, contract_type, schedule,
    salary_min_cents, salary_max_cents, status)
  values (pg_temp.biz('Obras Rápidas'), 'employment', '1312', current_date + 7, 'permanent', 'full_time', 100000, 120000, 'draft') $$,
  'Mas pode guardar um rascunho');

-- 2. Plano grátis (Miguel, por conta própria, sem construtor Pro): 1 oferta ativa; sem procurar pessoas.
select pg_temp.login_as('miguel@demo.easyhouse.pt');
select is((select is_pro from public.work_my_plan()), false, 'Miguel está no plano grátis');
select is((select max_offers from public.work_my_plan()), 1, 'Grátis: 1 oferta ativa');
select lives_ok($$ insert into public.job_offers (business_id, kind, concelho_id, start_date, contract_type, schedule,
    salary_min_cents, salary_max_cents, status)
  values (pg_temp.biz('Miguel'), 'employment', '1306', current_date + 7, 'permanent', 'full_time', 100000, 120000, 'published') $$,
  'Primeira oferta publicada');
select throws_ok($$ insert into public.job_offers (business_id, kind, concelho_id, start_date, contract_type, schedule,
    salary_min_cents, salary_max_cents, status)
  values (pg_temp.biz('Miguel'), 'employment', '1306', current_date + 7, 'permanent', 'full_time', 100000, 120000, 'published') $$,
  'P0001', 'work.err.planLimit', 'Segunda oferta ativa: limite do plano grátis');
select throws_ok($$ select * from public.workers_for_offer((select id from public.job_offers where business_id = pg_temp.biz('Miguel') limit 1)) $$,
  'P0001', 'work.err.proOnly', '"Procurar pessoas" só no Pro');

-- 3. Paulo (construtor Pro): 10 ofertas; "só portugueses" vai para revisão.
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select is((select is_pro from public.work_my_plan()), true, 'Paulo está no Pro');
select is((select max_offers from public.work_my_plan()), 10, 'Pro: até 10 ofertas ativas');
select ok((select has_site_management from public.work_my_plan()), 'Paulo tem gestão de obra');
with x as (
  insert into public.job_offers (business_id, kind, concelho_id, start_date, contract_type, schedule,
    salary_min_cents, salary_max_cents, notes, status)
  values (pg_temp.biz('Ribeiro'), 'employment', '1312', current_date + 7, 'permanent', 'full_time', 100000, 120000, 'Equipa simpática.', 'draft')
  returning id)
insert into state select 'porto', id from x;
insert into public.job_offer_trades (offer_id, trade_id)
  select pg_temp.s('porto'), id from public.catalog_items where list_key = 'trades' and key = 'mason';
update public.job_offers set status = 'published' where id = pg_temp.s('porto');
select is((select status from public.job_offers where id = pg_temp.s('porto')), 'published', 'Oferta no Porto publicada');
select lives_ok($$ insert into public.job_offers (business_id, kind, concelho_id, start_date, contract_type, schedule,
    salary_min_cents, salary_max_cents, notes, status)
  values (pg_temp.biz('Ribeiro'), 'employment', '1312', current_date + 7, 'permanent', 'full_time', 100000, 120000, 'Só portugueses, por favor.', 'published') $$,
  'Oferta com "só portugueses" aceite...');
select is((select status from public.job_offers where notes = 'Só portugueses, por favor.'), 'pending_review', '...mas fica em revisão');

-- 4. Andrei mostra interesse; Paulo vê o cartão sem contactos e pede para falar.
select pg_temp.login_as('andrei@demo.easyhouse.pt');
insert into state values ('resp', public.work_express_interest(pg_temp.offer('employment')));
select pg_temp.login_as('bikash@demo.easyhouse.pt');
select throws_ok($$ select public.work_request_contact(pg_temp.s('resp')) $$, 'P0001', 'work.err.forbidden', 'Só o dono pede contacto');
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select is((select short_name from public.work_offer_responses(pg_temp.offer('employment')) where response_id = pg_temp.s('resp')),
  'Andrei P.', 'Interessados: nome curto, sem contactos');
select lives_ok($$ select public.work_request_contact(pg_temp.s('resp')) $$, 'Paulo: Quero falar');
select throws_ok($$ select public.work_set_outcome(pg_temp.s('resp'), 'hired') $$, 'P0001', 'work.err.responseClosed',
  'Não contrata antes de ter o contacto');
select pg_temp.login_as('andrei@demo.easyhouse.pt');
select lives_ok($$ select public.work_answer_contact(pg_temp.s('resp'), true, null) $$, 'Andrei partilha o número (o do perfil)');
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select is((select phone from public.response_contact(pg_temp.s('resp'))), '912 345 678', 'Paulo vê o número depois de aceite');
select lives_ok($$ select public.work_set_outcome(pg_temp.s('resp'), 'hired') $$, 'Paulo marca contratado');
select throws_ok($$ select public.work_join_crew(pg_temp.s('resp')) $$, 'P0001', 'work.err.notConfirmed',
  'Juntar à equipa só depois de o trabalhador confirmar');
select pg_temp.login_as('andrei@demo.easyhouse.pt');
select lives_ok($$ select public.work_confirm_hired(pg_temp.s('resp')) $$, 'Andrei confirma');
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select lives_ok($$ select public.work_join_crew(pg_temp.s('resp')) $$, 'Paulo junta Andrei à equipa da obra');
select pg_temp.as_postgres();
select ok(exists (select 1 from public.crew_members where user_id = pg_temp.uid('andrei@demo.easyhouse.pt'))
  and exists (select 1 from public.user_area_roles where user_id = pg_temp.uid('andrei@demo.easyhouse.pt') and area = 'build' and role = 'site_worker')
  and exists (select 1 from public.audit_log where action = 'work:join_crew'),
  'Equipa com a conta do próprio Andrei, papel de equipa de obra e registo em audit_log');

-- 5. Convites: só quem aparece em "Procurar pessoas"; no máximo N por dia.
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select lives_ok($$ select public.work_invite(pg_temp.s('porto'), pg_temp.uid('bikash@demo.easyhouse.pt')) $$, 'Paulo convida Bikash (pedreiro no Porto)');
select pg_temp.as_postgres();
update public.settings set value = '1' where key = 'work_invites_per_day';
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select throws_ok($$ select public.work_invite(pg_temp.s('porto'), pg_temp.uid('andrei@demo.easyhouse.pt')) $$,
  'P0001', 'work.err.inviteLimit', 'Limite diário de convites');

select * from finish();
rollback;
