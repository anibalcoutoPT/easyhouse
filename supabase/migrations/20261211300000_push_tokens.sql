-- Notificações push da app (Etapa 7): só a preparação.
--
-- A app regista aqui o token Expo do telemóvel depois do login e apaga-o ao terminar sessão. Ainda NÃO há
-- envio: falta um remetente no servidor (Edge Function ou trigger com pg_net) que leia estes tokens e chame
-- https://exp.host/--/api/v2/push/send. Ver apps/mobile/PUSH.md.
--
--   * cada token pertence a um só utilizador; se o mesmo telemóvel entrar com outra conta, o token passa
--     para a conta nova (register_push_token, security definer, sempre com auth.uid());
--   * RLS: cada pessoa só vê e apaga os seus tokens; inserir/alterar só pela função;
--   * o token não dá acesso a nada (só permite enviar notificações a esse telemóvel pela conta Expo do
--     projeto), mas não sai da BD para o cliente de outras pessoas.

create table public.push_tokens (
  token text primary key check (char_length(token) between 10 and 300),
  user_id uuid not null references auth.users (id) on delete cascade,
  platform text not null check (platform in ('ios', 'android')),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index push_tokens_user_idx on public.push_tokens (user_id);

alter table public.push_tokens enable row level security;

create policy push_tokens_select_own on public.push_tokens
  for select to authenticated using (user_id = auth.uid());
create policy push_tokens_delete_own on public.push_tokens
  for delete to authenticated using (user_id = auth.uid());

revoke all on public.push_tokens from anon;
revoke insert, update on public.push_tokens from authenticated;
grant select, delete on public.push_tokens to authenticated;

create or replace function public.register_push_token(p_token text, p_platform text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'mobile.push.err'; end if;
  if p_token is null or p_token !~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]+\]$' or p_platform not in ('ios', 'android') then
    raise exception 'mobile.push.err';
  end if;
  insert into public.push_tokens (token, user_id, platform)
  values (p_token, auth.uid(), p_platform)
  on conflict (token) do update set user_id = auth.uid(), platform = excluded.platform, last_seen_at = now();
end;
$$;

revoke all on function public.register_push_token(text, text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;
