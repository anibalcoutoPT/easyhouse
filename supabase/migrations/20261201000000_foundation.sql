-- EasyHouse — Fase 0: fundações (contas, acessos, auditoria, configuração)
-- As tabelas das áreas (Serviços, Construir) entram em migrações seguintes, fase a fase.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Utilitário: updated_at automático
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Perfis (1:1 com auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  name text not null default '',
  phone text,
  locale text not null default 'pt' check (locale in ('pt', 'en')),
  district text,
  is_superadmin boolean not null default false,
  gdpr_consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Cria o perfil automaticamente quando alguém se regista
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'name', ''));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Papéis por área (no máximo um papel por área)
-- ---------------------------------------------------------------------------
create table public.user_area_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  area text not null check (area in ('build', 'services')),
  role text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, area),
  constraint valid_role check (
    (area = 'build' and role in ('family', 'mediator', 'builder', 'inspector', 'admin')) or
    (area = 'services' and role in ('client', 'professional', 'admin'))
  )
);
create trigger user_area_roles_updated_at before update on public.user_area_roles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Auditoria
-- ---------------------------------------------------------------------------
create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id),
  action text not null,
  entity text not null,
  entity_id uuid,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Configuração do modelo de negócio (editável pela Direção)
-- ---------------------------------------------------------------------------
create table public.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

insert into public.settings (key, value) values
  ('fees', '{"servicesCommissionPct":12,"servicesClientFeePct":3,"buildMediationFeePct":2,"buildSuccessFeePct":1.5}'),
  ('plans', '{"proMonthlyCents":2900,"casaTranquilaMonthlyCents":700}'),
  ('services_guarantee_days', '30');

-- ---------------------------------------------------------------------------
-- Funções de acesso usadas nas políticas RLS
-- (security definer para não entrar em recursão com o RLS de user_area_roles)
-- ---------------------------------------------------------------------------
create or replace function public.is_superadmin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_superadmin from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.has_role(p_area text, p_roles text[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_area_roles
    where user_id = auth.uid() and area = p_area and role = any (p_roles)
  );
$$;

create or replace function public.is_area_admin(p_area text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_superadmin() or public.has_role(p_area, array['admin']);
$$;

-- ---------------------------------------------------------------------------
-- Auditoria automática das alterações de acessos
-- ---------------------------------------------------------------------------
create or replace function public.audit_user_area_roles()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
  values (
    auth.uid(),
    lower(tg_op),
    'user_area_roles',
    coalesce(new.user_id, old.user_id),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end $$;

create trigger user_area_roles_audit after insert or update or delete on public.user_area_roles
  for each row execute function public.audit_user_area_roles();

-- Ninguém altera os próprios acessos (nem a Direção)
create or replace function public.prevent_self_role_change()
returns trigger language plpgsql as $$
begin
  if auth.uid() is not null and coalesce(new.user_id, old.user_id) = auth.uid() then
    raise exception 'Não pode alterar os seus próprios acessos';
  end if;
  return coalesce(new, old);
end $$;

create trigger user_area_roles_no_self before insert or update or delete on public.user_area_roles
  for each row execute function public.prevent_self_role_change();

-- Só a Direção pode mudar is_superadmin, e nunca o seu próprio
create or replace function public.protect_superadmin_flag()
returns trigger language plpgsql as $$
begin
  if new.is_superadmin is distinct from old.is_superadmin then
    if auth.uid() is not null and (not public.is_superadmin() or new.id = auth.uid()) then
      raise exception 'Sem permissão para alterar o acesso de Direção';
    end if;
  end if;
  return new;
end $$;

create trigger profiles_protect_superadmin before update on public.profiles
  for each row execute function public.protect_superadmin_flag();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.user_area_roles enable row level security;
alter table public.audit_log enable row level security;
alter table public.settings enable row level security;

-- profiles
create policy "ver o próprio perfil ou ser admin" on public.profiles for select
  using (id = auth.uid() or public.is_superadmin()
         or public.is_area_admin('build') or public.is_area_admin('services'));
create policy "editar o próprio perfil" on public.profiles for update
  using (id = auth.uid() or public.is_superadmin())
  with check (id = auth.uid() or public.is_superadmin());

-- user_area_roles
create policy "ver os próprios papéis ou ser Direção" on public.user_area_roles for select
  using (user_id = auth.uid() or public.is_superadmin());
create policy "Direção gere acessos (inserir)" on public.user_area_roles for insert
  with check (public.is_superadmin());
create policy "Direção gere acessos (alterar)" on public.user_area_roles for update
  using (public.is_superadmin()) with check (public.is_superadmin());
create policy "Direção gere acessos (remover)" on public.user_area_roles for delete
  using (public.is_superadmin());

-- audit_log: só leitura para a Direção; escrita só por triggers/servidor
create policy "Direção lê auditoria" on public.audit_log for select
  using (public.is_superadmin());

-- settings: leitura para utilizadores autenticados; escrita só Direção
create policy "autenticados leem configuração" on public.settings for select
  using (auth.role() = 'authenticated');
create policy "Direção altera configuração" on public.settings for update
  using (public.is_superadmin()) with check (public.is_superadmin());
