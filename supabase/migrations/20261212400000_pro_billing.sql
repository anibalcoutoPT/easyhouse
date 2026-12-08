-- Plano Pro — ajustes para o Stripe Billing (parte 9).
-- O Stripe envia o mesmo estado várias vezes (checkout.session.completed e customer.subscription.updated, ambos
-- com "trialing"). set_builder_subscription passa a aceitar "trial" quando a subscrição JÁ está em teste
-- (sem recomeçar os 30 dias); continua a recusar um segundo período de teste depois de o primeiro acabar.

create or replace function public.set_builder_subscription(
  p_builder_id uuid, p_status text, p_actor uuid default null,
  p_period_end timestamptz default null, p_ends_at timestamptz default null,
  p_customer text default null, p_subscription text default null, p_simulated boolean default false
) returns void language plpgsql security definer set search_path = public as $$
declare v_days int := coalesce((public.plan_settings() ->> 'proTrialDays')::int, 30); v_old public.builder_subscriptions;
begin
  if p_status not in ('trial', 'active', 'past_due', 'canceled') then raise exception 'plan.err.invalid'; end if;
  perform set_config('app.actor_id', coalesce(p_actor::text, ''), true);
  select * into v_old from public.builder_subscriptions where builder_id = p_builder_id for update;
  if p_status = 'trial' and coalesce(v_old.trial_used, false) and coalesce(v_old.status, '') <> 'trial' then
    raise exception 'plan.err.trialUsed';
  end if;

  insert into public.builder_subscriptions (builder_id, plan, status, trial_used, trial_ends_at, current_period_end,
                                            ends_at, stripe_customer_id, stripe_subscription_id, simulated)
  values (p_builder_id, 'pro', p_status, p_status = 'trial',
          case when p_status = 'trial' then coalesce(p_period_end, now() + make_interval(days => v_days)) end,
          p_period_end, p_ends_at, p_customer, p_subscription, p_simulated)
  on conflict (builder_id) do update set
    plan = 'pro',
    status = excluded.status,
    trial_used = public.builder_subscriptions.trial_used or excluded.trial_used,
    trial_ends_at = case
      when excluded.status = 'trial' and public.builder_subscriptions.status <> 'trial' then excluded.trial_ends_at
      else public.builder_subscriptions.trial_ends_at end,
    current_period_end = coalesce(excluded.current_period_end, public.builder_subscriptions.current_period_end),
    ends_at = case when excluded.status = 'canceled'
      then coalesce(excluded.ends_at, public.builder_subscriptions.current_period_end, now()) end,
    stripe_customer_id = coalesce(excluded.stripe_customer_id, public.builder_subscriptions.stripe_customer_id),
    stripe_subscription_id = coalesce(excluded.stripe_subscription_id, public.builder_subscriptions.stripe_subscription_id),
    simulated = excluded.simulated;

  if p_status = 'past_due' and coalesce(v_old.status, '') <> 'past_due' then
    perform public.notify_builder_managers(p_builder_id, 'notif.proPaymentFailed', '{}'::jsonb, '/construir/construtor/plano');
  end if;
end $$;
revoke execute on function public.set_builder_subscription(uuid, text, uuid, timestamptz, timestamptz, text, text, boolean)
  from public, anon, authenticated;
