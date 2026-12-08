-- Gestão da obra — envio das notificações push (parte 8).
--
-- Cada aviso fica em public.notifications (triggers da gestão da obra). A BD não fala com a Expo: quando entra
-- um aviso, um trigger com pg_net "acorda" a rota do servidor POST /api/push/enviar (Next.js), que reclama os
-- avisos ainda por enviar (push_sent_at), traduz o texto para o idioma da pessoa e envia pela Expo.
-- O pg_cron repete esse "acordar" a cada 5 minutos (se a rota esteve em baixo, nada se perde) e corre uma vez
-- por dia o alerta à mediadora dos trabalhos a mais sem resposta há 3 dias.
--
-- O endereço da rota e o segredo partilhado ficam em private.push_config (fora da API, sem acesso de clientes).
-- Sem linha em push_config nada é chamado. Em produção: ver apps/mobile/PUSH.md.

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.push_config (
  id boolean primary key default true check (id),
  url text not null check (url ~ '^https?://'),
  secret text not null check (char_length(secret) >= 12)
);
revoke all on private.push_config from public, anon, authenticated;

create or replace function private.ping_push_sender()
returns void language plpgsql security definer set search_path = public, extensions as $$
declare v private.push_config;
begin
  select * into v from private.push_config where id;
  if not found then return; end if;
  perform net.http_post(
    url := v.url,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v.secret),
    timeout_milliseconds := 10000
  );
end $$;
revoke all on function private.ping_push_sender() from public, anon, authenticated;

create or replace function private.notifications_ping()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform private.ping_push_sender();
  return null;
end $$;

drop trigger if exists notifications_push on public.notifications;
create trigger notifications_push after insert on public.notifications
  for each statement execute function private.notifications_ping();

-- O alerta à mediadora abre agora o separador Obras (criado na parte 5).
create or replace function public.remind_stale_change_orders()
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  with stale as (
    update public.change_orders c set reminded_at = now()
    where c.status = 'sent' and c.reminded_at is null and c.sent_at < now() - interval '3 days'
    returning c.id, c.work_id, c.description
  )
  insert into public.notifications (user_id, kind, params, url)
  select f.mediator_id, 'notif.changeOrderStale',
         jsonb_build_object('family', f.name, 'text', left(s.description, 120)),
         '/construir/mediadora/obras?obra=' || s.work_id
  from stale s join public.site_works w on w.id = s.work_id
  join public.projects p on p.id = w.project_id join public.families f on f.id = p.family_id
  where f.mediator_id is not null;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.remind_stale_change_orders() from public, anon, authenticated;

-- Tarefas agendadas (cron.schedule com nome substitui a anterior com o mesmo nome).
select cron.schedule('push-flush', '*/5 * * * *', 'select private.ping_push_sender()');
select cron.schedule('change-orders-stale', '0 9 * * *', 'select public.remind_stale_change_orders()');
