-- Testes de acesso (pgTAP). Correr com: pnpm supabase test db
-- A IA deve acrescentar aqui um teste por cada linha da matriz de docs/02-acessos.md.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

-- Simula o login de um utilizador
create or replace function pg_temp.login_as(p_email text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', (select id from auth.users where email = p_email), 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

select pg_temp.login_as('carla@demo.easyhouse.pt');
select is((select count(*)::int from public.user_area_roles), 1, 'Cliente só vê os seus papéis');
select is(public.has_role('build', array['family']), false, 'Cliente de Serviços não tem papel em Construir');

reset role;
select pg_temp.login_as('ines@demo.easyhouse.pt');
select ok((select count(*) from public.user_area_roles) >= 10, 'Direção vê todos os acessos');
select throws_ok(
  $$ delete from public.user_area_roles where user_id = auth.uid() $$,
  'Não pode alterar os seus próprios acessos'
);

select * from finish();
rollback;
