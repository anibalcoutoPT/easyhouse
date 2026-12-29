-- Backoffice "Listas": operações que faltavam ao ecrã (ativar/desativar com motivo e contagens das listas).
-- Correm com os direitos de quem chama (RLS e o trigger catalog_items_guard aplicam-se); o audit_log é escrito
-- pelo trigger audit_catalog_items, com o motivo.

-- Ativar ou desativar um item, sem mexer no resto (o motivo vai para o audit_log; obrigatório nas listas "Com regras").
create or replace function public.catalog_set_active(p_id uuid, p_active boolean, p_reason text default null)
returns void language plpgsql set search_path = public as $$
declare v_list text;
begin
  select list_key into v_list from public.catalog_items where id = p_id;
  if v_list is null or not public.can_manage_list(v_list) then raise exception 'catalog.err.forbidden'; end if;
  perform public.catalog_set_reason(p_reason);
  update public.catalog_items set active = p_active where id = p_id and active is distinct from p_active;
end $$;
revoke execute on function public.catalog_set_active(uuid, boolean, text) from public, anon;
grant execute on function public.catalog_set_active(uuid, boolean, text) to authenticated;

-- Coluna da esquerda: as listas que quem chama gere (a Direção vê todas), com o n.º de itens e de sugestões abertas.
create or replace function public.catalog_admin_lists()
returns table (key text, area text, name_pt text, kind text, sort_order integer, items bigint, open_suggestions bigint)
language sql stable security definer set search_path = public as $$
  select l.key, l.area, l.name_pt, l.kind, l.sort_order,
         case l.key
           when 'districts' then (select count(*) from public.districts)
           when 'municipalities' then (select count(*) from public.municipalities)
           else (select count(*) from public.catalog_items i where i.list_key = l.key) end,
         (select count(*) from public.catalog_suggestions s where s.list_key = l.key and s.status = 'open')
  from public.catalog_lists l
  where public.is_superadmin() or (l.kind <> 'imported' and public.can_manage_list(l.key))
  order by l.sort_order, l.key;
$$;
revoke execute on function public.catalog_admin_lists() from public, anon;
grant execute on function public.catalog_admin_lists() to authenticated;
