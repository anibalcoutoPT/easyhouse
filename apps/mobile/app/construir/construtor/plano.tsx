import { useState } from "react";
import { Linking, View } from "react-native";
import { daysLeft, formatEur } from "@easyhouse/shared";
import type { MessageKey } from "@easyhouse/i18n";
import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { apiFetch } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { fdate } from "@/lib/data/build-labels";
import { Button, Empty, H1, Loading, Note, Panel, Row, Screen, T, useToast } from "@/components/ui";

// /construir/construtor/plano — Plano (ecrã 6, app): Gratuito ou Pro, o que inclui, Experimentar 30 dias grátis,
// Gerir subscrição. Os pedidos vão a POST /api/obra/plano (o servidor verifica o papel e decide Stripe ou simulação).
// Com Stripe, o Checkout e o Customer Portal abrem no browser do telemóvel.
interface Plan {
  plan: string; status: string; is_pro: boolean; trial_used: boolean; trial_ends_at: string | null;
  current_period_end: string | null; ends_at: string | null; price_cents: number; trial_days: number;
  free_max_works: number; free_max_crew: number; active_works: number; crew_count: number;
}
type Action = "start" | "manage" | "cancel" | "fail" | "pay";

async function load() {
  const [{ data }, mode] = await Promise.all([
    supabase.rpc("my_plan"),
    apiFetch<{ mode: "stripe" | "simulated" }>("/api/obra/plano", { method: "GET" }),
  ]);
  const plan = ((Array.isArray(data) ? data[0] : data) as Plan | undefined) ?? null;
  return { plan, simulated: !mode.ok || mode.data.mode === "simulated" };
}

export default function PlanScreen() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const data = useLoad(load, []);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (data.loading || data.error) return <Loading error={data.error} onRetry={data.reload} />;
  const { plan, simulated } = data.data!;
  if (!plan) return <Screen><Empty icon="user" title={t("build.noBuilder")} body={t("build.noBuilderBody")} /></Screen>;

  const price = formatEur(plan.price_cents, locale);
  const status = plan.is_pro ? plan.status : "free";
  const run = async (action: Action) => {
    setBusy(true);
    setErr(null);
    const r = await apiFetch<{ url?: string }>("/api/obra/plano", { body: { action } });
    setBusy(false);
    if (!r.ok) return setErr(t(r.error === "http" ? "plan.err.generic" : (`mobile.api.${r.error}` as MessageKey)));
    if (r.data.url) return void Linking.openURL(r.data.url);
    toast(t(`plan.toast.${action}` as MessageKey));
    data.reload();
  };

  return (
    <Screen onRefresh={data.refresh} refreshing={data.refreshing}>
      <View>
        <H1>{t("plan.title")}</H1>
        <T tone="mut">{t("plan.sub")}</T>
      </View>
      <Panel tint title={t(`plan.status.${status}` as MessageKey)}>
        {plan.status === "trial" && plan.trial_ends_at && plan.is_pro && <T weight="bold">{t("plan.trialLeft", { n: Math.max(0, daysLeft(plan.trial_ends_at)) })}</T>}
        {plan.is_pro && plan.status === "active" && plan.current_period_end && <Note>{t("plan.nextCharge", { date: fdate(plan.current_period_end), price })}</Note>}
        {plan.status === "past_due" && <T tone="bad">{t("plan.pastDue")}</T>}
        {plan.status === "canceled" && plan.ends_at && <Note>{t(plan.is_pro ? "plan.endsOn" : "plan.ended", { date: fdate(plan.ends_at) })}</Note>}
        {!plan.is_pro && <Note>{t("plan.usage", { works: plan.active_works, maxWorks: plan.free_max_works, crew: plan.crew_count, maxCrew: plan.free_max_crew })}</Note>}
        <Row>
          {(!plan.is_pro || plan.status === "canceled") && (
            <Button icon="star" disabled={busy} onPress={() => run("start")}
              label={simulated ? t("plan.cta.simulated") : plan.trial_used ? t("plan.cta.subscribe", { price }) : t("plan.cta.trial", { n: plan.trial_days })} />
          )}
          {plan.is_pro && plan.status !== "canceled" && (
            <Button variant="ghost" disabled={busy} onPress={() => run("manage")} label={simulated ? t("plan.cta.cancelSim") : t("plan.cta.manage")} />
          )}
          {simulated && plan.is_pro && plan.status !== "canceled" && plan.status !== "past_due" && <Button variant="ghost" disabled={busy} onPress={() => run("fail")} label={t("plan.cta.failSim")} />}
          {simulated && plan.status === "past_due" && <Button disabled={busy} onPress={() => run("pay")} label={t("plan.cta.paySim")} />}
        </Row>
        {err && <T tone="bad">{err}</T>}
        {simulated && <Note>{t("plan.simulatedNote")}</Note>}
      </Panel>
      <Panel title={t("plan.free.title")}>
        <Note>{t("plan.free.price")}</Note>
        <T>• {t("plan.free.f1")}</T>
        <T>• {t("plan.free.f2", { n: plan.free_max_works })}</T>
        <T>• {t("plan.free.f3", { n: plan.free_max_crew })}</T>
        <T>• {t("plan.free.f4")}</T>
      </Panel>
      <Panel title={t("plan.pro.title")}>
        <Note>{t("plan.pro.price", { price, n: plan.trial_days })}</Note>
        <T>• {t("plan.pro.f1")}</T>
        <T>• {t("plan.pro.f2")}</T>
        <T>• {t("plan.pro.f3")}</T>
        <T>• {t("plan.pro.f4")}</T>
      </Panel>
    </Screen>
  );
}
