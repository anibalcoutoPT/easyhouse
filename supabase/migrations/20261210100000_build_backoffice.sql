-- Etapa 6 — Backoffice de Construir (V.casa_admin_verificacao, _ecoval, _casos, _moderacao, _metricas, _receita).
-- Verificação de construtores (aprovarB/rejeitarB), Validação ECO (ecoOk/ecoNo), Casos de apoio (resolver),
-- Moderação de avaliações (den) e hipóteses da Receita Construir. Cada decisão passa por uma função que
-- verifica o papel (admin de Construir ou Direção) e fica em audit_log (gatilhos audit_build e audit_settings).

-- ---------------------------------------------------------------------------
-- Emails novos
-- ---------------------------------------------------------------------------
alter table public.email_outbox drop constraint email_outbox_template_check;
alter table public.email_outbox add constraint email_outbox_template_check check (template in (
  'account_approved', 'account_info', 'account_rejected', 'complaint_resolved',
  'area_access_approved', 'area_access_rejected',
  'builder_published', 'builder_rejected', 'eco_approved', 'eco_rejected'));

-- ---------------------------------------------------------------------------
-- Construtores: dados da verificação (SLA de 3 dias úteis a contar de verification_requested_at)
-- ---------------------------------------------------------------------------
alter table public.builders drop constraint builders_status_check;
alter table public.builders
  add constraint builders_status_check check (status in ('pending', 'active', 'suspended', 'rejected')),
  add column verification_requested_at timestamptz not null default now(),
  add column verified_by uuid references public.profiles (id),
  add column verified_at timestamptz,
  add column verification_checks text[] not null default '{}',
  add column rejection_reason text check (rejection_reason is null or length(rejection_reason) <= 1000);

-- O construtor continua sem poder mexer no estado nem nos dados da verificação.
create or replace function public.builders_guard()
returns trigger language plpgsql as $$
begin
  if auth.uid() is null or public.is_area_admin('build') or current_setting('app.internal', true) = 'on' then
    return new;
  end if;
  if new.trading_name is distinct from old.trading_name or new.nif is distinct from old.nif
     or new.district is distinct from old.district or new.municipality is distinct from old.municipality
     or new.solutions is distinct from old.solutions or new.status is distinct from old.status
     or new.reliability_score is distinct from old.reliability_score or new.is_eco is distinct from old.is_eco
     or new.is_certified_guaranteed is distinct from old.is_certified_guaranteed or new.rating is distinct from old.rating
     or new.reviews_count is distinct from old.reviews_count or new.profile_views is distinct from old.profile_views
     or new.response_rate_pct is distinct from old.response_rate_pct or new.code is distinct from old.code
     or new.verification_requested_at is distinct from old.verification_requested_at
     or new.verified_by is distinct from old.verified_by or new.verified_at is distinct from old.verified_at
     or new.verification_checks is distinct from old.verification_checks
     or new.rejection_reason is distinct from old.rejection_reason then
    raise exception 'build.err.forbiddenField';
  end if;
  if new.next_start_date is distinct from old.next_start_date and new.next_start_date < current_date then
    raise exception 'build.err.pastDate';
  end if;
  new.availability_updated_at := now();
  return new;
end $$;

-- Ofertas ECO: quem decidiu e quando (SLA de 5 dias úteis a contar de created_at)
alter table public.eco_offers
  add column decided_by uuid references public.profiles (id),
  add column decided_at timestamptz;

-- ---------------------------------------------------------------------------
-- Denúncias de avaliações (st.den): decididas em 48 h
-- ---------------------------------------------------------------------------
create sequence if not exists public.review_report_ref_seq start 8;
create table public.review_reports (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique default ('D-' || nextval('public.review_report_ref_seq')),
  review_id uuid not null references public.builder_reviews (id) on delete cascade,
  reported_by uuid references public.profiles (id),
  reason text not null check (length(trim(reason)) > 0 and length(reason) <= 1000),
  status text not null default 'open' check (status in ('open', 'kept', 'removed')),
  decided_by uuid references public.profiles (id),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'open') = (decided_at is null))
);
create unique index review_reports_one_open on public.review_reports (review_id) where status = 'open';
create index review_reports_status on public.review_reports (status, created_at);
create trigger review_reports_updated_at before update on public.review_reports
  for each row execute function public.set_updated_at();
alter table public.review_reports enable row level security;

-- Quem denunciou vê as suas; o admin de Construir e a Direção veem todas. Escrita só pelas funções abaixo.
create policy "ler denúncias" on public.review_reports for select to authenticated
  using (reported_by = auth.uid() or public.is_area_admin('build'));

create trigger review_reports_audit_insert after insert on public.review_reports
  for each row execute function public.audit_build();
create trigger review_reports_audit_status after update of status on public.review_reports
  for each row execute function public.audit_build();

-- ---------------------------------------------------------------------------
-- Verificação de construtores: Aprovar e publicar (aprovarB) | Rejeitar (rejeitarB)
-- Pontos iguais a BUILDER_VERIFY_CHECKLIST em packages/shared/src/admin.ts.
-- ---------------------------------------------------------------------------
create or replace function public.verify_builder(p_builder_id uuid, p_checks text[])
returns void language plpgsql security definer set search_path = public as $$
declare v_status text; m record;
begin
  if not public.is_area_admin('build') then raise exception 'admin.err.forbidden'; end if;
  if public.is_builder_member(p_builder_id) then raise exception 'admin.err.self'; end if;
  select status into v_status from public.builders where id = p_builder_id for update;
  if not found then raise exception 'admin.err.notFound'; end if;
  if v_status <> 'pending' then raise exception 'admin.err.decided'; end if;
  if not (array['impic_licence', 'liability_insurance', 'nif_matches', 'verification_call'] <@ coalesce(p_checks, '{}')) then
    raise exception 'admin.err.checklist';
  end if;

  perform set_config('app.internal', 'on', true);
  -- Como no protótipo (b.fiab = 60): entra com fiabilidade inicial de 60.
  update public.builders
  set status = 'active', verified_by = auth.uid(), verified_at = now(),
      verification_checks = p_checks, reliability_score = greatest(reliability_score, 60), rejection_reason = null
  where id = p_builder_id;
  perform set_config('app.internal', 'off', true);

  update public.builder_documents set verification_status = 'valid', verified_by = auth.uid()
  where builder_id = p_builder_id and verification_status = 'pending';

  for m in select user_id from public.builder_members where builder_id = p_builder_id loop
    perform public.queue_email(m.user_id, 'builder_published', '{}'::jsonb);
  end loop;
end $$;

create or replace function public.reject_builder(p_builder_id uuid, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_status text; m record;
begin
  if not public.is_area_admin('build') then raise exception 'admin.err.forbidden'; end if;
  if public.is_builder_member(p_builder_id) then raise exception 'admin.err.self'; end if;
  if p_reason is not null and length(p_reason) > 1000 then raise exception 'admin.err.invalid'; end if;
  select status into v_status from public.builders where id = p_builder_id for update;
  if not found then raise exception 'admin.err.notFound'; end if;
  if v_status <> 'pending' then raise exception 'admin.err.decided'; end if;

  perform set_config('app.internal', 'on', true);
  update public.builders
  set status = 'rejected', verified_by = auth.uid(), verified_at = now(), rejection_reason = nullif(trim(p_reason), '')
  where id = p_builder_id;
  perform set_config('app.internal', 'off', true);

  for m in select user_id from public.builder_members where builder_id = p_builder_id loop
    perform public.queue_email(m.user_id, 'builder_rejected', jsonb_build_object('reason', nullif(trim(p_reason), '')));
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Validação ECO: Atribuir ECO | Atribuir ECO+ (ecoOk) | Rejeitar (ecoNo)
-- ---------------------------------------------------------------------------
create or replace function public.decide_eco_offer(p_offer_id uuid, p_decision text, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_offer public.eco_offers; m record;
begin
  if not public.is_area_admin('build') then raise exception 'admin.err.forbidden'; end if;
  if p_decision not in ('eco', 'eco_plus', 'reject') then raise exception 'admin.err.invalid'; end if;
  if p_reason is not null and length(p_reason) > 1000 then raise exception 'admin.err.invalid'; end if;
  select * into v_offer from public.eco_offers where id = p_offer_id for update;
  if not found then raise exception 'admin.err.notFound'; end if;
  if public.is_builder_member(v_offer.builder_id) then raise exception 'admin.err.self'; end if;
  if v_offer.status <> 'pending' then raise exception 'admin.err.decided'; end if;

  if p_decision = 'reject' then
    update public.eco_offers
    set status = 'rejected', rejection_reason = nullif(trim(p_reason), ''), decided_by = auth.uid(), decided_at = now()
    where id = v_offer.id;
  else
    update public.eco_offers
    set status = 'approved', level = p_decision, decided_by = auth.uid(), decided_at = now()
    where id = v_offer.id;
    perform set_config('app.internal', 'on', true);
    update public.builders set is_eco = true where id = v_offer.builder_id;
    perform set_config('app.internal', 'off', true);
  end if;

  for m in select user_id from public.builder_members where builder_id = v_offer.builder_id loop
    perform public.queue_email(m.user_id, case when p_decision = 'reject' then 'eco_rejected' else 'eco_approved' end,
                               jsonb_build_object('ref', v_offer.ref, 'level', nullif(p_decision, 'reject')));
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Casos de apoio: Marcar resolvido (resolver)
-- ---------------------------------------------------------------------------
create or replace function public.resolve_support_case(p_case_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_case public.support_cases;
begin
  select * into v_case from public.support_cases where id = p_case_id for update;
  if not found then
    if public.is_area_admin('build') or public.is_area_admin('services') then raise exception 'admin.err.notFound'; end if;
    raise exception 'admin.err.forbidden';
  end if;
  if not public.is_area_admin(v_case.area) then raise exception 'admin.err.forbidden'; end if;
  if v_case.status <> 'open' then raise exception 'admin.err.decided'; end if;
  update public.support_cases set status = 'resolved', resolved_by = auth.uid(), resolved_at = now() where id = v_case.id;
end $$;

-- ---------------------------------------------------------------------------
-- Moderação: Manter | Remover avaliação (den)
-- A nota e o número de avaliações do construtor são agregados guardados: ao remover, tira-se esta avaliação
-- da média (média dos quatro critérios) e desconta-se uma no total.
-- ---------------------------------------------------------------------------
create or replace function public.decide_review_report(p_report_id uuid, p_decision text)
returns void language plpgsql security definer set search_path = public as $$
declare v_report public.review_reports; v_review public.builder_reviews; v_builder public.builders; v_stars numeric;
begin
  if not public.is_area_admin('build') then raise exception 'admin.err.forbidden'; end if;
  if p_decision not in ('keep', 'remove') then raise exception 'admin.err.invalid'; end if;
  select * into v_report from public.review_reports where id = p_report_id for update;
  if not found then raise exception 'admin.err.notFound'; end if;
  if v_report.status <> 'open' then raise exception 'admin.err.decided'; end if;
  select * into v_review from public.builder_reviews where id = v_report.review_id for update;
  if public.is_builder_member(v_review.builder_id) then raise exception 'admin.err.self'; end if;

  update public.review_reports
  set status = case when p_decision = 'keep' then 'kept' else 'removed' end, decided_by = auth.uid(), decided_at = now()
  where id = v_report.id;

  if p_decision = 'remove' and v_review.status = 'published' then
    update public.builder_reviews set status = 'hidden' where id = v_review.id;
    select * into v_builder from public.builders where id = v_review.builder_id for update;
    v_stars := (v_review.quality + v_review.schedule + v_review.price + v_review.communication) / 4.0;
    perform set_config('app.internal', 'on', true);
    update public.builders
    set reviews_count = greatest(v_builder.reviews_count - 1, 0),
        rating = case when v_builder.reviews_count <= 1 then 0
                      else least(5, greatest(0, round((v_builder.rating * v_builder.reviews_count - v_stars)
                                                      / (v_builder.reviews_count - 1), 1))) end
    where id = v_builder.id;
    perform set_config('app.internal', 'off', true);
  end if;
end $$;

-- O construtor denuncia uma avaliação sua (o motivo vai para a Moderação). Devolve a referência (D-n).
create or replace function public.report_builder_review(p_review_id uuid, p_reason text)
returns text language plpgsql security definer set search_path = public as $$
declare v_review public.builder_reviews; v_ref text;
begin
  select * into v_review from public.builder_reviews where id = p_review_id;
  if not found or not public.is_builder_member(v_review.builder_id) then raise exception 'build.err.notFound'; end if;
  if v_review.status <> 'published' then raise exception 'build.err.transition'; end if;
  if p_reason is null or length(trim(p_reason)) = 0 or length(p_reason) > 1000 then raise exception 'build.err.reportReason'; end if;
  if exists (select 1 from public.review_reports where review_id = p_review_id and status = 'open') then
    raise exception 'build.err.alreadyReported';
  end if;
  insert into public.review_reports (review_id, reported_by, reason) values (p_review_id, auth.uid(), trim(p_reason))
  returning ref into v_ref;
  return v_ref;
end $$;

-- ---------------------------------------------------------------------------
-- Receita Construir: hipóteses do cenário anual (cfg do protótipo). As % vêm de settings.fees.
-- O RLS de settings só deixa a Direção alterar; audit_settings regista a alteração.
-- ---------------------------------------------------------------------------
insert into public.settings (key, value) values
  ('build_revenue', '{"worksPerYear":120,"avgWorkValueCents":15000000,"mediators":4}')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Execução só por utilizadores autenticados
-- ---------------------------------------------------------------------------
revoke execute on function public.verify_builder(uuid, text[]) from public, anon;
revoke execute on function public.reject_builder(uuid, text) from public, anon;
revoke execute on function public.decide_eco_offer(uuid, text, text) from public, anon;
revoke execute on function public.resolve_support_case(uuid) from public, anon;
revoke execute on function public.decide_review_report(uuid, text) from public, anon;
revoke execute on function public.report_builder_review(uuid, text) from public, anon;
grant execute on function public.verify_builder(uuid, text[]) to authenticated;
grant execute on function public.reject_builder(uuid, text) to authenticated;
grant execute on function public.decide_eco_offer(uuid, text, text) to authenticated;
grant execute on function public.resolve_support_case(uuid) to authenticated;
grant execute on function public.decide_review_report(uuid, text) to authenticated;
grant execute on function public.report_builder_review(uuid, text) to authenticated;

alter publication supabase_realtime add table public.review_reports;
