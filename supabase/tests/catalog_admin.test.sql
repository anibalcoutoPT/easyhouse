-- Backoffice "Listas" (pgTAP): quem vê que listas, ativar/desativar com motivo e as regras que valem no ecrã.
-- Correr com: pnpm supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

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

create or replace function pg_temp.item(p_list text, p_key text) returns uuid language sql as $$
  select id from public.catalog_items where list_key = p_list and key = p_key;
$$;

-- João (admin de Construir): vê as listas de Construir, Gestão de obra e Trabalho; não vê as de Serviços nem as comuns.
select pg_temp.login_as('joao@demo.easyhouse.pt');
select ok(exists (select 1 from public.catalog_admin_lists() where key = 'cg_stages'), 'Admin de Construir vê as etapas da Casa Garantida');
select ok(exists (select 1 from public.catalog_admin_lists() where key = 'trades'), 'Admin de Construir vê os ofícios (Trabalho)');
select ok(not exists (select 1 from public.catalog_admin_lists() where key = 'service_categories'), 'Admin de Construir não vê as listas de Serviços');
select ok(not exists (select 1 from public.catalog_admin_lists() where area = 'comuns'), 'Admin de Construir não vê as listas comuns');
select is((select items::int from public.catalog_admin_lists() where key = 'typologies'),
          (select count(*)::int from public.catalog_items where list_key = 'typologies'), 'Contagem de itens da lista');

-- Lista "Com regras": desativar sem motivo é recusado; com motivo fica no audit_log.
select throws_ok($$ select public.catalog_set_active(pg_temp.item('finishes', 'superior'), false, '') $$,
                 'catalog.err.reasonRequired', 'Desativar numa lista com regras pede motivo');
select lives_ok($$ select public.catalog_set_active(pg_temp.item('finishes', 'superior'), false, 'Deixou de se usar') $$,
                'Desativar com motivo');
select is((select active from public.catalog_items where id = pg_temp.item('finishes', 'superior')), false, 'Item desativado');
-- Lista editável: desativa sem motivo.
select lives_ok($$ select public.catalog_set_active(pg_temp.item('typologies', 't1'), false) $$, 'Lista editável: desativa sem motivo');
-- Não pode mexer nas listas de Serviços.
select throws_ok($$ select public.catalog_set_active(pg_temp.item('service_categories', 'plumber'), false) $$,
                 'catalog.err.forbidden', 'Admin de Construir não desativa itens de Serviços');

select pg_temp.as_postgres();
select ok(exists (select 1 from public.audit_log where action = 'catalog_item_update' and after ->> 'reason' = 'Deixou de se usar'),
          'O motivo fica no audit_log');

-- Marta (admin de Serviços): não vê as listas de Construir.
select pg_temp.login_as('marta@demo.easyhouse.pt');
select ok(not exists (select 1 from public.catalog_admin_lists() where key = 'typologies'), 'Admin de Serviços não vê as listas de Construir');

-- Inês (Direção): vê todas, incluindo as importadas; o português de Portugal não se desativa.
select pg_temp.login_as('ines@demo.easyhouse.pt');
select is((select count(*)::int from public.catalog_admin_lists()), (select count(*)::int from public.catalog_lists), 'A Direção vê todas as listas');
select throws_ok($$ select public.catalog_set_active(pg_temp.item('ui_languages', 'pt-PT'), false) $$,
                 'catalog.err.ptLocked', 'pt-PT não se desativa');

select * from finish();
rollback;
