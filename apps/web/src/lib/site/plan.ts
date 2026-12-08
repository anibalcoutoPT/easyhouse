import "server-only";
import Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "@/lib/supabase/server";
import type { PlanInfo } from "@/lib/site/data";

// Plano Pro dos construtores. Dois modos, pela presença de STRIPE_SECRET_KEY:
//  * stripe    — Stripe Billing (modo teste): Checkout de subscrição mensal (preço de settings.plans, 30 dias grátis
//                na 1.ª vez) e Customer Portal para gerir/cancelar; os estados chegam pelo webhook.
//  * simulated — sem chaves: os mesmos estados (teste → ativa → em atraso → cancelada) mudados aqui.
// Em ambos, a BD é a fonte da verdade (set_builder_subscription, só com a service role; audit_log pelo trigger)
// e is_builder_pro decide o acesso. Quem pede é sempre verificado como gestor do construtor (my_plan com a sessão).

export type PlanMode = "stripe" | "simulated";
export const planMode = (): PlanMode => (process.env.STRIPE_SECRET_KEY ? "stripe" : "simulated");

let client: Stripe | null = null;
const stripe = () => (client ??= new Stripe(process.env.STRIPE_SECRET_KEY!));

export type PlanAction = "start" | "manage" | "cancel" | "fail" | "pay";
export type PlanResult = { ok: true; url?: string } | { ok: false; error: string; status: number };

export async function myPlan(supabase: SupabaseClient): Promise<PlanInfo | null> {
  const { data } = await supabase.rpc("my_plan");
  return ((Array.isArray(data) ? data[0] : data) as PlanInfo | undefined) ?? null;
}

async function setStatus(builderId: string, status: string, actor: string | null, extra: {
  periodEnd?: Date | null; endsAt?: Date | null; customer?: string | null; subscription?: string | null; simulated?: boolean;
} = {}): Promise<string | null> {
  const { error } = await createServiceClient().rpc("set_builder_subscription", {
    p_builder_id: builderId, p_status: status, p_actor: actor,
    p_period_end: extra.periodEnd?.toISOString() ?? null, p_ends_at: extra.endsAt?.toISOString() ?? null,
    p_customer: extra.customer ?? null, p_subscription: extra.subscription ?? null, p_simulated: extra.simulated ?? false,
  });
  if (!error) return null;
  return /plan\.err\.[A-Za-z]+/.exec(error.message)?.[0] ?? "plan.err.generic";
}

const days = (n: number) => new Date(Date.now() + n * 86_400_000);

export async function runPlanAction(supabase: SupabaseClient, userId: string, email: string | null, action: PlanAction, origin: string): Promise<PlanResult> {
  const plan = await myPlan(supabase);
  if (!plan) return { ok: false, error: "site.err.notFound", status: 404 };
  const back = `${origin}/construir/construtor/plano`;

  if (planMode() === "stripe") {
    if (action === "start") {
      if (plan.is_pro && plan.status !== "canceled") return { ok: false, error: "plan.err.alreadyPro", status: 409 };
      const { data: sub } = await createServiceClient().from("builder_subscriptions").select("stripe_customer_id").eq("builder_id", plan.builder_id).maybeSingle();
      const session = await stripe().checkout.sessions.create({
        mode: "subscription",
        customer: (sub?.stripe_customer_id as string | null) ?? undefined,
        customer_email: sub?.stripe_customer_id ? undefined : email ?? undefined,
        client_reference_id: plan.builder_id,
        line_items: [{
          quantity: 1,
          price_data: { currency: "eur", unit_amount: plan.price_cents, recurring: { interval: "month" }, product_data: { name: "EasyHouse Pro" } },
        }],
        subscription_data: {
          metadata: { builder_id: plan.builder_id, actor_id: userId },
          ...(plan.trial_used ? {} : { trial_period_days: plan.trial_days }),
        },
        metadata: { builder_id: plan.builder_id, actor_id: userId, kind: "builder_pro" },
        success_url: `${back}?ok=1`,
        cancel_url: back,
      });
      return session.url ? { ok: true, url: session.url } : { ok: false, error: "plan.err.generic", status: 502 };
    }
    if (action === "manage") {
      const { data: sub } = await createServiceClient().from("builder_subscriptions").select("stripe_customer_id").eq("builder_id", plan.builder_id).maybeSingle();
      if (!sub?.stripe_customer_id) return { ok: false, error: "plan.err.noSubscription", status: 409 };
      const portal = await stripe().billingPortal.sessions.create({ customer: sub.stripe_customer_id as string, return_url: back });
      return { ok: true, url: portal.url };
    }
    return { ok: false, error: "plan.err.invalid", status: 400 };
  }

  // Simulação (sem chaves Stripe): o mesmo fluxo de estados, sem dinheiro.
  let err: string | null = null;
  if (action === "start") {
    if (plan.is_pro && plan.status !== "canceled") return { ok: false, error: "plan.err.alreadyPro", status: 409 };
    err = plan.trial_used
      ? await setStatus(plan.builder_id, "active", userId, { periodEnd: days(30), simulated: true })
      : await setStatus(plan.builder_id, "trial", userId, { simulated: true });
  } else if (action === "manage" || action === "cancel") {
    if (!plan.is_pro) return { ok: false, error: "plan.err.noSubscription", status: 409 };
    const end = plan.status === "trial" ? plan.trial_ends_at : plan.current_period_end;
    err = await setStatus(plan.builder_id, "canceled", userId, { endsAt: end ? new Date(end) : new Date(), simulated: true });
  } else if (action === "fail") {
    err = await setStatus(plan.builder_id, "past_due", userId, { simulated: true });
  } else if (action === "pay") {
    err = await setStatus(plan.builder_id, "active", userId, { periodEnd: days(30), simulated: true });
  }
  return err ? { ok: false, error: err, status: 409 } : { ok: true };
}

// ---------------------------------------------------------------------------
// Webhook (Stripe Billing): estados da subscrição → builder_subscriptions
// ---------------------------------------------------------------------------
const MAP: Partial<Record<Stripe.Subscription.Status, string>> = {
  trialing: "trial", active: "active", past_due: "past_due", unpaid: "past_due", canceled: "canceled", incomplete_expired: "canceled",
};

async function builderFor(sub: Stripe.Subscription): Promise<string | null> {
  if (sub.metadata?.builder_id) return sub.metadata.builder_id;
  const { data } = await createServiceClient().from("builder_subscriptions").select("builder_id").eq("stripe_subscription_id", sub.id).maybeSingle();
  return (data?.builder_id as string | undefined) ?? null;
}

async function syncSubscription(sub: Stripe.Subscription, override?: string): Promise<void> {
  const builderId = await builderFor(sub);
  const status = override ?? MAP[sub.status];
  if (!builderId || !status) return;
  const end = sub.current_period_end ? new Date(sub.current_period_end * 1000) : null;
  await setStatus(builderId, status, sub.metadata?.actor_id ?? null, {
    periodEnd: status === "trial" && sub.trial_end ? new Date(sub.trial_end * 1000) : end,
    endsAt: status === "canceled" ? (sub.ended_at ? new Date(sub.ended_at * 1000) : end) : null,
    customer: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
    subscription: sub.id,
  });
}

function invoiceSubscriptionId(inv: Stripe.Invoice): string | null {
  const s = (inv as unknown as { subscription?: string | { id: string } | null }).subscription;
  return typeof s === "string" ? s : s?.id ?? null;
}

/** Trata os eventos do Plano Pro; devolve false se o evento não é do Pro (o webhook segue com os outros casos). */
export async function handleProEvent(event: Stripe.Event): Promise<boolean> {
  switch (event.type) {
    case "checkout.session.completed": {
      const s = event.data.object;
      if (s.mode !== "subscription" || s.metadata?.kind !== "builder_pro" || typeof s.subscription !== "string") return false;
      await syncSubscription(await stripe().subscriptions.retrieve(s.subscription));
      return true;
    }
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const sub = event.data.object;
      if (!(await builderFor(sub))) return false;
      await syncSubscription(sub, event.type === "customer.subscription.deleted" ? "canceled" : undefined);
      return true;
    }
    case "invoice.paid":
    case "invoice.payment_failed": {
      const id = invoiceSubscriptionId(event.data.object);
      if (!id) return false;
      const sub = await stripe().subscriptions.retrieve(id);
      if (!(await builderFor(sub))) return false;
      // Fatura de 0 € no início do teste: mantém "trial".
      if (event.type === "invoice.paid" && sub.status === "trialing") return true;
      await syncSubscription(sub, event.type === "invoice.paid" ? "active" : "past_due");
      return true;
    }
    default:
      return false;
  }
}
