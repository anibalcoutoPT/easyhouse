-- Registo de contas e validação pela administração (protótipo: regHTML, regStatus, Novas contas)
-- e pedidos de acesso a uma área (ecrã "sem acesso" → Pedir acesso / Quero uma mediadora).
--
-- Quem cria os pedidos de conta é o servidor (server action de /registo, com a service role):
-- Cliente e Família ficam logo 'approved' e recebem o papel; Profissional, Construtor e Fiscal
-- ficam 'pending' e sem papel até a administração da área decidir.

-- ---------------------------------------------------------------------------
-- Pedidos de conta
-- ---------------------------------------------------------------------------
create table public.account_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  requested_type text not null check (requested_type in ('client', 'family', 'professional', 'builder', 'inspector')),
  area text not null check (area in ('build', 'services')),
  requested_role text not null,
  data jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'info', 'approved', 'rejected')),
  admin_message text,
  reject_reason text,
  decided_by uuid references public.profiles (id),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint account_requests_type_matches check (
    (requested_type = 'client'       and area = 'services' and requested_role = 'client') or
    (requested_type = 'family'       and area = 'build'    and requested_role = 'family') or
    (requested_type = 'professional' and area = 'services' and requested_role = 'professional') or
    (requested_type = 'builder'      and area = 'build'    and requested_role = 'builder') or
    (requested_type = 'inspector'    and area = 'build'    and requested_role = 'inspector')
  )
);
create index account_requests_area_status on public.account_requests (area, status);
create trigger account_requests_updated_at before update on public.account_requests
  for each row execute function public.set_updated_at();

-- Documentos enviados no registo (ficheiros no bucket privado "documentos-registo")
create table public.account_documents (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.account_requests (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  doc_type text not null check (doc_type in (
    'id_document', 'liability_insurance', 'impic_licence', 'professional_card',
    'professional_liability_insurance', 'other')),
  storage_path text not null unique,
  file_name text not null,
  uploaded_at timestamptz not null default now()
);
create index account_documents_request on public.account_documents (request_id);

-- ---------------------------------------------------------------------------
-- Regras de alteração dos pedidos de conta
--  * O próprio utilizador só pode passar de 'info' para 'pending' (respondeu ao pedido de informação).
--  * A administração da área decide (pending/info → approved/info/rejected), mas nunca o seu próprio pedido.
--  * Tipo, área, papel pedido e dono não mudam depois de criados.
-- (auth.uid() nulo = servidor com service role, seed ou migrações.)
-- ---------------------------------------------------------------------------
create or replace function public.account_requests_guard()
returns trigger language plpgsql as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if new.user_id is distinct from old.user_id
     or new.requested_type is distinct from old.requested_type
     or new.area is distinct from old.area
     or new.requested_role is distinct from old.requested_role
     or new.created_at is distinct from old.created_at then
    raise exception 'Estes dados do pedido de conta não podem ser alterados';
  end if;

  if old.user_id = auth.uid() then
    if not (old.status = 'info' and new.status = 'pending'
            and new.data = old.data
            and new.admin_message is not distinct from old.admin_message
            and new.reject_reason is not distinct from old.reject_reason
            and new.decided_by is not distinct from old.decided_by
            and new.decided_at is not distinct from old.decided_at) then
      raise exception 'Não pode decidir o seu próprio pedido de conta';
    end if;
    return new;
  end if;

  if new.status is distinct from old.status and new.status in ('info', 'approved', 'rejected') then
    new.decided_by := auth.uid();
    new.decided_at := now();
  end if;
  return new;
end $$;

create trigger account_requests_guard before update on public.account_requests
  for each row execute function public.account_requests_guard();

-- Auditoria: criação e mudanças de estado ficam em audit_log
create or replace function public.audit_account_requests()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
  values (
    auth.uid(),
    case when tg_op = 'INSERT' then 'insert' else 'status:' || new.status end,
    'account_requests',
    new.id,
    case when tg_op = 'UPDATE' then jsonb_build_object('status', old.status) end,
    jsonb_build_object('status', new.status, 'requested_type', new.requested_type, 'area', new.area,
                       'user_id', new.user_id, 'admin_message', new.admin_message, 'reject_reason', new.reject_reason)
  );
  return new;
end $$;

create trigger account_requests_audit_insert after insert on public.account_requests
  for each row execute function public.audit_account_requests();
create trigger account_requests_audit_status after update on public.account_requests
  for each row when (old.status is distinct from new.status)
  execute function public.audit_account_requests();

-- ---------------------------------------------------------------------------
-- Pedidos de acesso a uma área (cadeado no seletor Construir | Serviços)
-- ---------------------------------------------------------------------------
create table public.area_access_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  area text not null check (area in ('build', 'services')),
  reason text not null default 'access' check (reason in ('access', 'mediator')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  decided_by uuid references public.profiles (id),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
-- No máximo um pedido em aberto por pessoa e área
create unique index area_access_requests_one_open on public.area_access_requests (user_id, area) where status = 'pending';

create or replace function public.audit_area_access_requests()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
  values (auth.uid(), case when tg_op = 'INSERT' then 'insert' else 'status:' || new.status end,
          'area_access_requests', new.id,
          case when tg_op = 'UPDATE' then to_jsonb(old) end, to_jsonb(new));
  return new;
end $$;

create trigger area_access_requests_audit after insert or update on public.area_access_requests
  for each row execute function public.audit_area_access_requests();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.account_requests enable row level security;
alter table public.account_documents enable row level security;
alter table public.area_access_requests enable row level security;

-- account_requests: o próprio vê o seu; admin da área vê os da área; Direção vê todos (is_area_admin inclui Direção)
create policy "ver o próprio pedido ou ser admin da área" on public.account_requests for select
  using (user_id = auth.uid() or public.is_area_admin(area));
create policy "responder ao pedido de informação" on public.account_requests for update
  using (user_id = auth.uid() and status = 'info')
  with check (user_id = auth.uid() and status = 'pending');
create policy "admin da área decide" on public.account_requests for update
  using (public.is_area_admin(area) and user_id <> auth.uid())
  with check (public.is_area_admin(area) and user_id <> auth.uid());
-- Sem insert/delete para utilizadores: o registo é criado pelo servidor.

-- account_documents
create policy "ver os próprios documentos ou ser admin da área" on public.account_documents for select
  using (
    user_id = auth.uid()
    or exists (select 1 from public.account_requests r
               where r.id = request_id and public.is_area_admin(r.area))
  );
create policy "enviar documentos ao próprio pedido em aberto" on public.account_documents for insert
  with check (
    user_id = auth.uid()
    and storage_path like auth.uid()::text || '/%'
    and exists (select 1 from public.account_requests r
                where r.id = request_id and r.user_id = auth.uid() and r.status in ('pending', 'info'))
  );

-- area_access_requests: o próprio pede e vê os seus; a Direção vê e decide todos
create policy "ver os próprios pedidos de acesso ou ser Direção" on public.area_access_requests for select
  using (user_id = auth.uid() or public.is_superadmin());
create policy "pedir acesso a uma área sem papel" on public.area_access_requests for insert
  with check (
    user_id = auth.uid()
    and status = 'pending'
    and decided_by is null
    and not exists (select 1 from public.user_area_roles ur where ur.user_id = auth.uid() and ur.area = area_access_requests.area)
  );
create policy "Direção decide pedidos de acesso" on public.area_access_requests for update
  using (public.is_superadmin() and user_id <> auth.uid())
  with check (public.is_superadmin() and user_id <> auth.uid());

-- ---------------------------------------------------------------------------
-- Storage: bucket privado para os documentos do registo
-- Caminho: <user_id>/<request_id>/<doc_type>-<timestamp>.<ext>
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documentos-registo', 'documentos-registo', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "documentos-registo: o próprio envia para a sua pasta" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'documentos-registo'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (select 1 from public.account_requests r
                where r.user_id = auth.uid() and r.status in ('pending', 'info'))
  );
create policy "documentos-registo: o próprio ou admin da área lê" on storage.objects for select to authenticated
  using (
    bucket_id = 'documentos-registo'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (select 1 from public.account_requests r
                 where r.user_id::text = (storage.foldername(name))[1] and public.is_area_admin(r.area))
    )
  );
