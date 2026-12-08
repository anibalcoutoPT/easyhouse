-- Gestão da obra — o que família, mediadora e fiscal veem (ecrãs 10 e 11).
-- Eles não leem site_works (tem a tarefa do dia, o capítulo da mão de obra…); esta função devolve só o
-- necessário para chegar aos trabalhos a mais e ao diário partilhado das obras de que fazem parte.
-- Nunca devolve valores internos (custos, gasto, desvio). Obras externas nunca aparecem (não têm projeto).

create or replace function public.my_party_works()
returns table (
  work_id uuid,
  project_id uuid,
  title text,
  family_name text,
  builder_name text,
  pending_change_orders integer,
  stale_change_orders integer,
  last_shared_diary date
)
language sql stable security definer set search_path = public as $$
  select w.id, p.id, p.title, f.name, b.trading_name,
    (select count(*)::int from public.change_orders c where c.work_id = w.id and c.status = 'sent'),
    (select count(*)::int from public.change_orders c where c.work_id = w.id and c.status = 'sent'
       and c.sent_at < now() - interval '3 days'),
    (select max(d.day) from public.site_diary d where d.work_id = w.id and d.shared_with_family)
  from public.site_works w
  join public.projects p on p.id = w.project_id
  join public.families f on f.id = p.family_id
  join public.builders b on b.id = p.builder_id
  where public.is_project_party(p.id)
  order by p.created_at desc;
$$;

revoke all on function public.my_party_works() from public, anon;
grant execute on function public.my_party_works() to authenticated;
