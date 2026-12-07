"use client";
import { useState, useTransition } from "react";
import { buildRevenueScenario, formatEur, type BuildRevenueHypotheses, type FeeSettings } from "@easyhouse/shared";
import { useLocale, useT } from "@/lib/i18n-client";
import { useToast } from "@/components/ui/Toast";
import { saveBuildRevenue } from "@/app/admin/actions";

// Cenário anual da Receita Construir (V.casa_admin_receita): o cálculo muda enquanto se escreve, como no protótipo,
// e "Guardar hipóteses" grava em settings. As percentagens vêm de settings.fees (só leitura aqui).
type Field = keyof BuildRevenueHypotheses;

export function BuildRevenueView({ hypotheses, fees }: {
  hypotheses: BuildRevenueHypotheses;
  fees: Pick<FeeSettings, "buildMediationFeePct" | "buildSuccessFeePct">;
}) {
  const t = useT();
  const locale = useLocale();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [form, setForm] = useState<Record<Field, string>>({
    worksPerYear: String(hypotheses.worksPerYear),
    avgWorkValueCents: String(hypotheses.avgWorkValueCents / 100),
    mediators: String(hypotheses.mediators),
  });
  const eur = (c: number) => formatEur(c, locale);
  const num = (v: string) => Math.max(0, Number(v) || 0);
  const h: BuildRevenueHypotheses = {
    worksPerYear: Math.round(num(form.worksPerYear)),
    avgWorkValueCents: Math.round(num(form.avgWorkValueCents) * 100),
    mediators: Math.round(num(form.mediators)),
  };
  const r = buildRevenueScenario(h, fees);
  const bars: [string, number][] = [
    [t("admin.buildRevenue.mediation"), r.mediationCents],
    [t("admin.buildRevenue.success"), r.successCents],
  ];
  const max = Math.max(1, ...bars.map((b) => b[1]));
  const pct = (v: number) => `${v.toLocaleString(locale === "en" ? "en-GB" : "pt-PT")} %`;

  const input = (k: Field, label: string, step = 1) => (
    <label className="f">
      {label}
      <input type="number" min={0} step={step} value={form[k]} onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))} />
    </label>
  );
  const fixed = (label: string, value: string) => (
    <label className="f">{label}<input value={value} readOnly disabled /></label>
  );
  const save = () =>
    start(async () => {
      setError("");
      const res = await saveBuildRevenue(h as unknown as Record<string, unknown>);
      if (!res.ok) return setError(t(res.error as `${string}.${string}`));
      toast(t("admin.buildRevenue.saved"));
    });

  return (
    <>
      <h1 data-testid="revenue-year">{t("admin.buildRevenue.title", { amount: eur(Math.round(r.yearCents / 100_000) * 100_000) })}</h1>
      <p className="sub">{t("admin.buildRevenue.sub")}</p>
      <div className="two">
        <div className="panel">
          <h2>{t("admin.buildRevenue.hypotheses")}</h2>
          <div className="hyp">
            {input("worksPerYear", t("admin.buildRevenue.worksPerYear"))}
            {input("avgWorkValueCents", t("admin.buildRevenue.avgValue"), 1000)}
            {fixed(t("admin.buildRevenue.mediationPct"), pct(fees.buildMediationFeePct))}
            {fixed(t("admin.buildRevenue.successPct"), pct(fees.buildSuccessFeePct))}
            {input("mediators", t("admin.buildRevenue.mediators"))}
          </div>
          <p className="note" style={{ marginTop: 10 }}>{t("admin.buildRevenue.feesNote")}</p>
          <p className="note">{t("admin.buildRevenue.partnersNote")}</p>
          <div className="row">
            <button className="btn" type="button" disabled={pending} onClick={save}>{t("admin.buildRevenue.save")}</button>
            <span className="err" role="alert">{error}</span>
          </div>
        </div>
        <div className="panel">
          <div className="stats" style={{ marginBottom: 8 }}>
            <div className="stat"><b>{eur(r.perWorkCents)}</b><span>{t("admin.buildRevenue.perWork")}</span></div>
            <div className="stat"><b>{eur(r.perMediatorCents)}</b><span>{t("admin.buildRevenue.perMediator")}</span></div>
            <div className="stat"><b>{r.worksPerMediator}</b><span>{t("admin.buildRevenue.worksPerMediator")}</span></div>
          </div>
          <div className="bars">
            {bars.map(([label, v]) => (
              <div className="bar" key={label}>
                <span>{label}</span>
                <i style={{ width: `${((v / max) * 100).toFixed(1)}%`, minWidth: v ? 4 : 0 }} />
                <em>{eur(v)}</em>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
