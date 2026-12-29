-- Testes das listas da plataforma (pgTAP): regras dos itens, listas com regras, importadas, RLS e migração dos dados.
-- Correr com: pnpm supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(40);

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

create or replace function pg_temp.as_anon() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('role', 'anon', true);
end $$;

create or replace function pg_temp.item(p_list text, p_key text) returns uuid language sql as $$
  select id from public.catalog_items where list_key = p_list and key = p_key;
$$;

-- A soma das etapas é verificada já em cada instrução (e não só no fim da transação do teste).
set constraints public.catalog_items_sum immediate;

-- ---------------------------------------------------------------------------
-- Migração dos dados: nenhum registo ficou sem item
-- ---------------------------------------------------------------------------
select is((select count(*)::int from public.catalog_lists), 26, '26 listas criadas');
select is((select count(*)::int from public.municipalities), 308, '308 concelhos (CAOP)');
select is((select count(*)::int from public.districts), 20, '18 distritos e 2 regiões autónomas');
select is_empty($$ select l.key, u from public.catalog_lists l, unnest(l.used_by) u
  where not exists (select 1 from information_schema.columns c where c.table_schema = 'public'
                    and c.table_name = split_part(u, '.', 1) and c.column_name = split_part(u, '.', 2)) $$,
  'Todas as colunas em used_by existem');
select is_empty($$ select l.key, u.key from public.catalog_lists l cross join lateral public.catalog_count_uses(l.key) u
  where l.kind <> 'imported' and not exists (select 1 from public.catalog_items i where i.list_key = l.key and i.key = u.key) $$,
  'Nenhum registo aponta para um item que não existe');
select is_empty($$ select district from (select district from public.profiles union all select district from public.professionals
  union all select district from public.builders union all select district from public.families union all select district from public.projects
  union all select district from public.quote_requests) x where district is not null and district not in (select name from public.districts) $$,
  'Todos os distritos guardados existem na lista importada');
select is_empty($$ select locale from public.profiles where locale not in (select key from public.catalog_items where list_key = 'ui_languages') $$,
  'Línguas dos perfis migradas para pt-PT / en');
select is_empty($$ select type from public.builder_documents where type in ('licence', 'insurance', 'id') $$,
  'Tipos de documento do construtor migrados');
select is_empty($$ select 1 from public.service_reviews where scores = '{}' union all select 1 from public.builder_reviews where scores = '{}' $$,
  'Avaliações com os critérios guardados (scores)');
select is((select count(*)::int from public.quote_chapters), (select count(*)::int from public.catalog_items where list_key = 'quote_chapters'),
  'Tabela espelho dos capítulos igual à lista');

-- ---------------------------------------------------------------------------
-- Leitura
-- ---------------------------------------------------------------------------
select is(public.catalog_label(pg_temp.item('typologies', 't2'), 'ro'), 'T2', 'catalog_label cai para pt-PT quando falta a tradução');
select is(public.catalog_label(pg_temp.item('service_categories', 'plumber'), 'en'), 'Plumber', 'catalog_label devolve a tradução quando existe');
select is((select label from public.catalog_list('trades', 'en') where key = 'mason'), 'Mason', 'catalog_list devolve o nome na língua pedida');
select is((select count(*)::int from public.catalog_list('municipalities') where parent_key = '13'), 18, 'Concelhos do distrito do Porto');

-- ---------------------------------------------------------------------------
-- Admin de Construir (joao): edita as suas listas
-- ---------------------------------------------------------------------------
select pg_temp.login_as('joao@demo.easyhouse.pt');
select lives_ok($$ select public.catalog_save_item('trades', null, '{"pt-PT":"Calceteiro","en":"Paver"}') $$, 'Admin Construir cria um ofício');
select is((select key from public.catalog_items where list_key = 'trades' and labels ->> 'pt-PT' = 'Calceteiro'), 'calceteiro',
  'A key nasce do nome pt-PT');
select throws_ok($$ select public.catalog_save_item('trades', null, '{"en":"Welder"}') $$, 'catalog.err.ptRequired',
  'Não se grava um item sem pt-PT');
select throws_ok($$ select public.catalog_save_item('trades', null, '{"pt-PT":"   "}') $$, 'catalog.err.ptRequired',
  'Nome pt-PT só com espaços também é recusado');
select throws_ok($$ update public.catalog_items set key = 'outro' where id = pg_temp.item('trades', 'mason') $$, 'catalog.err.keyImmutable',
  'A key de um item nunca muda');
select throws_ok($$ select public.catalog_save_item('quote_chapters', null, '{"pt-PT":"Capítulo novo"}', '{"share":"x"}') $$, 'catalog.err.extra',
  'Campos extra validados contra a definição da lista');

-- Não se apaga um item em uso; desativa-se
select throws_ok($$ select public.catalog_delete_item(pg_temp.item('typologies', 't3')) $$, 'catalog.err.inUse',
  'Não se apaga um item em uso');
select lives_ok($$ select public.catalog_save_item('typologies', pg_temp.item('typologies', 't3'), null, null, null, null, false) $$,
  'Um item em uso desativa-se');
select lives_ok($$ select public.catalog_delete_item(pg_temp.item('trades', 'calceteiro')) $$, 'Um item nunca usado apaga-se');

-- Listas com regras: motivo obrigatório, soma das etapas = 100 %, contratos existentes não mudam
select throws_ok($$ update public.catalog_items set extra = '{"factor":1.3}' where id = pg_temp.item('finishes', 'superior') $$,
  'catalog.err.reasonRequired', 'Lista com regras: alteração sem motivo é recusada');
select throws_ok($$ select public.catalog_update_extras('cg_stages',
    jsonb_build_array(jsonb_build_object('id', pg_temp.item('cg_stages', 'award_site'), 'extra', '{"percent":20}'::jsonb)), 'Mais na adjudicação') $$,
  'catalog.err.sum', 'A soma das etapas da Casa Garantida tem de dar 100 %');

create temp table stages_before on commit drop as
  select project_id, ord, name_key, pct from public.project_stages;
select lives_ok($$ select public.catalog_update_extras('cg_stages', jsonb_build_array(
    jsonb_build_object('id', pg_temp.item('cg_stages', 'award_site'), 'extra', '{"percent":20}'::jsonb),
    jsonb_build_object('id', pg_temp.item('cg_stages', 'completion'), 'extra', '{"percent":0}'::jsonb)), 'Nova regra de pagamentos') $$,
  'Etapas alteradas (soma 100 %) com motivo');
select is_empty($$ select project_id, ord, name_key, pct from public.project_stages except select * from stages_before $$,
  'Um contrato existente não muda quando a lista muda');
select pg_temp.as_postgres();
select ok((select count(*) from public.audit_log where entity = 'catalog_items' and after ->> 'reason' = 'Nova regra de pagamentos') = 2,
  'A alteração fica em audit_log com o motivo');
create temp table new_project on commit drop as
with p as (
  insert into public.projects (family_id, builder_id, title, municipality, district, contract_value_cents, mediation_fee_pct, success_fee_pct)
  select family_id, builder_id, 'Obra nova', municipality, district, 10000000, mediation_fee_pct, success_fee_pct from public.projects limit 1
  returning id)
select id from p;
select is((select count(*)::int from public.project_stages where project_id = (select id from new_project)), 0, 'Obra nova ainda sem etapas');
select is(public.create_project_stages((select id from new_project)), 7, 'Obra nova recebe as etapas da lista');
select is((select pct from public.project_stages where project_id = (select id from new_project) and ord = 1), 20,
  'Obra nova fica com as % novas (a lista no momento da criação)');

-- Pontos da vistoria: a vistoria guarda a sua cópia
select is_empty($$ select 1 from public.inspections where cardinality(checklist_keys) = 0 $$, 'Vistorias existentes com os pontos guardados');

-- ---------------------------------------------------------------------------
-- Listas importadas e RLS
-- ---------------------------------------------------------------------------
select pg_temp.login_as('ines@demo.easyhouse.pt');
select throws_ok($$ insert into public.catalog_items (list_key, key, labels) values ('districts', 'x', '{"pt-PT":"X"}') $$,
  'catalog.err.imported', 'As importadas não se editam (nem pela Direção)');
select throws_ok($$ update public.municipalities set name = 'X' where code = '1304' $$, '42501', null,
  'Concelhos só mudam por importação');
select throws_ok($$ select public.catalog_save_item('ui_languages', pg_temp.item('ui_languages', 'pt-PT'), null, null, null, null, false) $$,
  'catalog.err.ptLocked', 'O pt-PT não se desativa');

select pg_temp.login_as('marta@demo.easyhouse.pt');
select throws_ok($$ select public.catalog_save_item('typologies', null, '{"pt-PT":"T5"}') $$, 'catalog.err.forbidden',
  'RLS: admin Serviços não edita listas de Construir (função)');
select is_empty($$ update public.catalog_items set labels = '{"pt-PT":"X"}' where list_key = 'typologies' returning id $$,
  'RLS: admin Serviços não edita listas de Construir (tabela)');
select lives_ok($$ select public.catalog_save_item('service_categories', (select id from public.catalog_items where list_key = 'service_categories' and key = 'painter'),
    '{"pt-PT":"Pintor de interiores","en":"Painter"}', '{"icon":"painter"}') $$, 'Admin Serviços edita as suas listas');

select pg_temp.as_anon();
select is((select count(*)::int from public.catalog_items where list_key = 'typologies' and key = 't3'), 0, 'Sem sessão: itens inativos não aparecem');
select ok((select count(*) from public.catalog_items where list_key = 'trades') > 0, 'Sem sessão: lê os itens ativos (registos)');

select * from finish();
rollback;
