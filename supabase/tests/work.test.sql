-- Trabalho (Parte 2, pgTAP): RLS, publicação, salário mínimo, ofertas para cada pessoa e schema sem dados sensíveis.
-- Correr com: pnpm supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(43);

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

create or replace function pg_temp.uid(p_email text) returns uuid language sql as $$
  select id from auth.users where email = p_email;
$$;

create or replace function pg_temp.offer(p_kind text) returns uuid language sql as $$
  select o.id from public.job_offers o join public.business_profiles b on b.id = o.business_id
  where b.legal_name like 'Ribeiro%' and o.kind = p_kind;
$$;

-- Schema: nunca guardar dados que permitam discriminar.
select is((select count(*)::integer from information_schema.columns
           where table_schema = 'public' and table_name = 'worker_profiles'
             and column_name ~* '(nationalit|nacionalidad|birth|nascimento|gender|genero|género|(^|_)sex|photo|foto|(^|_)age($|_)|idade|ethnic|etnia|religi)'),
          0, 'worker_profiles não tem colunas de nacionalidade, idade, género, sexo ou foto');
select ok((select relrowsecurity from pg_class where oid = 'public.worker_profiles'::regclass), 'RLS ligado em worker_profiles');
select is((select count(*)::integer from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
             and c.relname in ('worker_profiles', 'worker_trades', 'worker_areas', 'worker_photos', 'business_profiles',
                               'job_offers', 'job_offer_trades', 'job_offer_includes', 'job_responses', 'work_references', 'reports')),
          0, 'RLS ligado em todas as tabelas do Trabalho');

-- Seed e papéis
select is((select role from public.user_area_roles where user_id = pg_temp.uid('andrei@demo.easyhouse.pt') and area = 'work'), 'worker', 'Andrei tem o papel worker');
select is((select role from public.user_area_roles where user_id = pg_temp.uid('miguel@demo.easyhouse.pt') and area = 'work'), 'self_employed', 'Miguel é por conta própria');
select is((select role from public.user_area_roles where user_id = pg_temp.uid('miguel@demo.easyhouse.pt') and area = 'services'), 'professional', 'Miguel continua profissional de Serviços (perfil misto)');
select is((select role from public.user_area_roles where user_id = pg_temp.uid('paulo@demo.easyhouse.pt') and area = 'work'), 'business', 'Paulo é empresa');
select is((select count(*)::integer from public.municipalities), 308, '308 concelhos');

-- RLS: a empresa nunca lê worker_profiles nem os dados de quem procura trabalho diretamente.
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select is((select count(*)::integer from public.worker_profiles), 0, 'Empresa não lê worker_profiles diretamente');
select is((select count(*)::integer from public.worker_trades), 0, 'Empresa não lê worker_trades');
select is((select count(*)::integer from public.worker_areas), 0, 'Empresa não lê worker_areas');
select is((select count(*)::integer from public.profiles where email = 'andrei@demo.easyhouse.pt'), 0, 'Empresa não lê a conta (email/telemóvel) do trabalhador');

-- workers_for_offer: só a dona, sem contactos, mesmo ofício e zona.
select is((select array_agg(short_name order by short_name) from public.workers_for_offer(pg_temp.offer('employment'))),
          array['Andrei P.'], 'Pedreiro em Gondomar: só o Andrei (o Bikash não tem Gondomar)');
select ok(not exists (select 1 from information_schema.routines r
                      join information_schema.parameters p on p.specific_name = r.specific_name
                      where r.routine_schema = 'public' and r.routine_name = 'workers_for_offer'
                        and p.parameter_mode = 'OUT' and p.parameter_name ~* '(phone|email|telem|contact)'),
          'workers_for_offer não devolve contactos');
select is((select positive_references from public.workers_for_offer(pg_temp.offer('employment')) limit 1), 0, 'Referências positivas contadas');

select pg_temp.login_as('rogerio@demo.easyhouse.pt');
select throws_ok($$ select * from public.workers_for_offer(pg_temp.offer('employment')) $$, 'P0001', 'work.err.forbidden',
                 'Outra empresa não procura pessoas para uma oferta que não é sua');

-- "Obras Rápidas" (pendente) não publica.
select ok(not public.can_publish((select id from public.business_profiles where legal_name = 'Obras Rápidas, Lda.')), 'Obras Rápidas não pode publicar');
select throws_ok($$
  insert into public.job_offers (business_id, kind, concelho_id, start_date, contract_type, schedule, salary_min_cents, salary_max_cents, status)
  values ((select id from public.business_profiles where user_id = auth.uid()), 'employment', '1312', current_date + 10,
          'permanent', 'full_time', 100000, 120000, 'published') $$,
  'P0001', 'work.err.cannotPublish', 'Obras Rápidas: publicar é recusado');
select lives_ok($$
  insert into public.job_offers (business_id, kind, concelho_id, start_date, contract_type, schedule, salary_min_cents, salary_max_cents)
  values ((select id from public.business_profiles where user_id = auth.uid()), 'employment', '1312', current_date + 10,
          'permanent', 'full_time', 100000, 120000) $$,
  'Obras Rápidas: guardar rascunho é permitido');
select throws_ok($$ update public.business_profiles set verification_status = 'verified' where user_id = auth.uid() $$,
  'P0001', 'work.err.verificationLocked', 'O dono não se verifica a si próprio');

-- Salário abaixo do mínimo é recusado (o mínimo vem de settings).
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select throws_ok($$
  insert into public.job_offers (business_id, kind, concelho_id, start_date, contract_type, schedule, salary_min_cents, salary_max_cents)
  values ((select id from public.business_profiles where user_id = auth.uid()), 'employment', '1304', current_date + 10,
          'permanent', 'full_time', 80000, 100000) $$,
  'P0001', 'work.err.belowMinWage', 'Salário abaixo do mínimo é recusado');
select throws_ok($$
  insert into public.job_offers (business_id, kind, concelho_id, start_date, contract_type, schedule, salary_min_cents, salary_max_cents)
  values ((select id from public.business_profiles where user_id = auth.uid()), 'employment', '1304', current_date + 10,
          'permanent', 'full_time', 170000, 150000) $$,
  '23514', null, 'Salário mínimo maior que o máximo é recusado');
select throws_ok($$
  insert into public.job_offers (business_id, kind, concelho_id, start_date, price_mode, status, notes)
  values ((select id from public.business_profiles where user_id = auth.uid()), 'employment', '1304', current_date + 10, 'quote', 'draft', null) $$,
  '23514', null, 'Emprego sem salário é recusado');

-- Palavras proibidas mandam a oferta para revisão.
select lives_ok($$
  insert into public.job_offers (business_id, kind, concelho_id, start_date, contract_type, schedule, salary_min_cents, salary_max_cents, notes, status)
  values ((select id from public.business_profiles where user_id = auth.uid()), 'employment', '1304', current_date + 10,
          'permanent', 'full_time', 100000, 120000, 'Procuramos pedreiros. Só portugueses.', 'published') $$,
  'Oferta com palavras proibidas é aceite...');
select is((select status from public.job_offers where notes = 'Procuramos pedreiros. Só portugueses.'), 'pending_review', '...mas fica em revisão');
select throws_ok($$ update public.job_offers set status = 'published' where notes = 'Procuramos pedreiros. Só portugueses.' $$,
  'P0001', 'work.err.inReview', 'O dono não tira a oferta da revisão');
select throws_ok($$
  insert into public.job_offer_trades (offer_id, list_key, trade_id)
  values (pg_temp.offer('subcontract'), 'trades', (select id from public.catalog_items where list_key = 'job_includes' and key = 'meals')) $$,
  '23503', null, 'Um item de outra lista não serve como ofício (FK composta)');

-- offers_for_me: bikash não vê a subempreitada; miguel vê; andrei vê o emprego de Gondomar.
select pg_temp.login_as('bikash@demo.easyhouse.pt');
select is((select count(*)::integer from public.offers_for_me() where kind = 'subcontract'), 0, 'Bikash não vê a subempreitada');
select is((select count(*)::integer from public.offers_for_me()), 0, 'Bikash não vê o emprego de Gondomar (não é zona dele)');
select pg_temp.login_as('miguel@demo.easyhouse.pt');
select is((select count(*)::integer from public.offers_for_me() where kind = 'subcontract'), 1, 'Miguel (por conta própria com IMPIC) vê a subempreitada');
select pg_temp.login_as('andrei@demo.easyhouse.pt');
select is((select array_agg(kind) from public.offers_for_me()), array['employment'], 'Andrei vê o emprego de Gondomar e não a subempreitada');
select is((select include_keys from public.offers_for_me() limit 1), array['meals'], 'Oferta com refeições');

-- Respostas e contactos: só o trabalhador partilha; antes disso a empresa não vê o contacto.
select pg_temp.as_postgres();
select lives_ok($$ insert into public.job_responses (offer_id, worker_user_id, origin)
  values (pg_temp.offer('employment'), pg_temp.uid('andrei@demo.easyhouse.pt'), 'interest') $$, 'Interesse do Andrei (as funções da Parte 3 fazem isto)');
select pg_temp.login_as('andrei@demo.easyhouse.pt');
select throws_ok($$ update public.job_responses set contact_shared_at = now() $$, '42501', null, 'O trabalhador não altera a resposta diretamente');
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select is((select count(*)::integer from public.job_responses), 1, 'A empresa vê a resposta à SUA oferta');
select throws_ok($$ select * from public.response_contact((select id from public.job_responses limit 1)) $$,
  'P0001', 'work.err.contactNotShared', 'Contacto antes de ser partilhado: negado');
select throws_ok($$ select public.work_share_contact((select id from public.job_responses limit 1)) $$,
  'P0001', 'work.err.forbidden', 'A empresa não partilha o contacto pelo trabalhador');
select pg_temp.login_as('andrei@demo.easyhouse.pt');
select lives_ok($$ select public.work_share_contact((select id from public.job_responses limit 1), '912 000 111') $$, 'O Andrei partilha o contacto');
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select is((select phone from public.response_contact((select id from public.job_responses limit 1))), '912 000 111', 'Depois de partilhado, a empresa vê o telemóvel');
select pg_temp.login_as('rogerio@demo.easyhouse.pt');
select is((select count(*)::integer from public.job_responses), 0, 'Outra empresa não vê respostas que não são suas');

-- Referências só 30 dias depois de uma contratação confirmada pelos dois lados.
select pg_temp.login_as('paulo@demo.easyhouse.pt');
select throws_ok($$ insert into public.work_references (response_id, to_user, would_recommend)
  values ((select id from public.job_responses limit 1), pg_temp.uid('andrei@demo.easyhouse.pt'), true) $$,
  '42501', null, 'Referência antes da contratação: negada');

-- Denúncias com motivo da lista.
select lives_ok($$ insert into public.reports (target_kind, target_id, reason) values ('offer', pg_temp.offer('employment'), 'asks_money') $$,
  'Denúncia com motivo da lista');
select throws_ok($$ insert into public.reports (target_kind, target_id, reason) values ('offer', pg_temp.offer('subcontract'), 'inventado') $$,
  'P0001', 'catalog.err.unknownItem', 'Motivo fora da lista é recusado');

select * from finish();
rollback;
