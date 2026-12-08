import { getLocale, getT } from "@/lib/i18n";
import { fdate } from "@/lib/build/labels";
import { eur } from "@/lib/build/labels";
import { getMyPlan } from "@/lib/site/data";
import { planMode } from "@/lib/site/plan";
import { daysLeft } from "@easyhouse/shared";
import { EmptyState } from "@/components/ui/EmptyState";
import { PlanButtons } from "./PlanButtons";

// /construir/construtor/plano — Plano (ecrã 6, web): Gratuito ou Pro, o que inclui, Experimentar 30 dias grátis,
// Gerir subscrição. Sem chaves Stripe: "Ativar Pro (teste)" com os mesmos estados (lib/site/plan.ts).
export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const [{ ok }, t, locale, plan] = await Promise.all([searchParams, getT(), getLocale(), getMyPlan()]);
  if (!plan) return <EmptyState icon="user" title={t("build.noBuilder")} body={t("build.noBuilderBody")} />;
  const simulated = planMode() === "simulated";
  const price = eur(plan.price_cents, locale);
  const status = plan.is_pro ? plan.status : "free";
  const trialLeft = plan.status === "trial" && plan.trial_ends_at ? Math.max(0, daysLeft(plan.trial_ends_at)) : null;

  const startLabel = plan.trial_used ? t("plan.cta.subscribe", { price }) : t("plan.cta.trial", { n: plan.trial_days });
  const actions = !plan.is_pro || plan.status === "canceled"
    ? [{ action: "start" as const, label: simulated ? t("plan.cta.simulated") : startLabel, testId: "plan-start" }]
    : [
        { action: "manage" as const, label: simulated ? t("plan.cta.cancelSim") : t("plan.cta.manage"), ghost: true, testId: "plan-manage" },
        ...(simulated && plan.status !== "past_due" ? [{ action: "fail" as const, label: t("plan.cta.failSim"), ghost: true }] : []),
        ...(simulated && plan.status === "past_due" ? [{ action: "pay" as const, label: t("plan.cta.paySim") }] : []),
      ];

  return (
    <>
      <h1>{t("plan.title")}</h1>
      <p className="sub">{t("plan.sub")}</p>
      {ok && <p className="bd eco" style={{ display: "inline-block", marginBottom: 12 }}>{t("plan.checkoutOk")}</p>}
      <div className="panel tint" data-testid="plan-status" data-status={status}>
        <h2>{t(`plan.status.${status}`)}</h2>
        {trialLeft !== null && <p><b>{t("plan.trialLeft", { n: trialLeft })}</b></p>}
        {plan.status === "active" && plan.is_pro && plan.current_period_end && <p className="meta">{t("plan.nextCharge", { date: fdate(plan.current_period_end), price })}</p>}
        {plan.status === "past_due" && <p className="err">{t("plan.pastDue")}</p>}
        {plan.status === "canceled" && plan.ends_at && <p className="meta">{t(plan.is_pro ? "plan.endsOn" : "plan.ended", { date: fdate(plan.ends_at) })}</p>}
        {!plan.is_pro && <p className="meta">{t("plan.usage", { works: plan.active_works, maxWorks: plan.free_max_works, crew: plan.crew_count, maxCrew: plan.free_max_crew })}</p>}
        <PlanButtons actions={actions} />
        {simulated && <p className="note">{t("plan.simulatedNote")}</p>}
      </div>
      <div className="two">
        <div className="panel planbox">
          <h2>{t("plan.free.title")}</h2>
          <p className="meta">{t("plan.free.price")}</p>
          <ul>
            <li>{t("plan.free.f1")}</li>
            <li>{t("plan.free.f2", { n: plan.free_max_works })}</li>
            <li>{t("plan.free.f3", { n: plan.free_max_crew })}</li>
            <li>{t("plan.free.f4")}</li>
          </ul>
        </div>
        <div className="panel planbox">
          <h2>{t("plan.pro.title")}</h2>
          <p className="meta">{t("plan.pro.price", { price, n: plan.trial_days })}</p>
          <ul>
            <li>{t("plan.pro.f1")}</li>
            <li>{t("plan.pro.f2")}</li>
            <li>{t("plan.pro.f3")}</li>
            <li>{t("plan.pro.f4")}</li>
          </ul>
        </div>
      </div>
    </>
  );
}
