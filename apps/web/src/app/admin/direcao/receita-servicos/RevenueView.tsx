"use client";
import { useState, useTransition } from "react";
import { formatEur, servicesRevenue, type ServicesRevenueHypotheses } from "@easyhouse/shared";
import { useLocale, useT } from "@/lib/i18n-client";
import { useToast } from "@/components/ui/Toast";
import { saveServicesRevenue } from "@/app/admin/actions";
import type { RevenueData } from "@/lib/admin/data";

// Receita Serviços: hipóteses mensais editáveis (o cálculo muda enquanto se escreve, como no protótipo)
// e "Guardar hipóteses" grava em settings. Percentagens e preços dos planos vêm de settings (fees, plans).
type Field = keyof ServicesRevenueHypotheses;

export function RevenueView({ data }: { data: RevenueData }) {
  const t = useT();
  const locale = useLocale();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [form, setForm] = useState<Record<Field, string>>({
    paidJobsPerMonth: String(data.hypotheses.paidJobsPerMonth),
    avgTicketCents: String(data.hypotheses.avgTicketCents / 100),
    proSubscribers: String(data.hypotheses.proSubscribers),
    casaTranquilaSubscribers: String(data.hypotheses.casaTranquilaSubscribers),
  });
  const [error, setError] = useState("");
  const eur = (c: number) => formatEur(c, locale);
  const num = (v: string) => Math.max(0, Number(v) || 0);
  const h: ServicesRevenueHypotheses = {
    paidJobsPerMonth: Math.round(num(form.paidJobsPerMonth)),
    avgTicketCents: Math.round(num(form.avgTicketCents) * 100),
    proSubscribers: Math.round(num(form.proSubscribers)),
    casaTranquilaSubscribers: Math.round(num(form.casaTranquilaSubscribers)),
  };
  const r = servicesRevenue(h, { servicesCommissionPct: data.commissionPct, servicesClientFeePct: data.clientFeePct }, data.plans);
  const rows: [string, number][] = [
    [t("admin.rev.commission"), r.commissionCents],
    [t("admin.rev.clientFee"), r.clientFeeCents],
    [t("admin.rev.pro"), r.proCents],
    [t("admin.rev.tranquila"), r.casaTranquilaCents],
  ];
  const max = Math.max(1, ...rows.map((x) => x[1]));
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
      const res = await saveServicesRevenue(h as unknown as Record<string, unknown>);
      if (!res.ok) return setError(t(res.error as `${string}.${string}`));
      toast(t("admin.rev.saved"));
    });
  const rz = data.realized;

  return (
    <>
      <h1>{t("admin.rev.title", { value: eur(r.monthCents) })}</h1>
      <p className="sub">{t("admin.rev.sub")}</p>
      <div className="two">
        <div className="panel">
          <h2>{t("admin.rev.hypotheses")}</h2>
          <div className="hyp">
            {input("paidJobsPerMonth", t("admin.rev.paidJobs"))}
            {input("avgTicketCents", t("admin.rev.avgTicket"), 0.01)}
            {fixed(t("admin.rev.commissionPct"), `${data.commissionPct} %`)}
            {fixed(t("admin.rev.clientFeePct"), `${data.clientFeePct} %`)}
          </div>
          <div className="hyp" style={{ marginTop: 10 }}>
            {input("proSubscribers", t("admin.rev.proN"))}
            {fixed(t("admin.rev.proPrice"), eur(data.plans.proMonthlyCents))}
            {input("casaTranquilaSubscribers", t("admin.rev.tranquilaN"))}
            {fixed(t("admin.rev.tranquilaPrice"), eur(data.plans.casaTranquilaMonthlyCents))}
          </div>
          <p className="note">{t("admin.rev.feesNote")}</p>
          <div className="row">
            <button className="btn" type="button" disabled={pending} onClick={save}>{t("admin.rev.save")}</button>
            <span className="err" role="alert">{error}</span>
          </div>
        </div>
        <div className="panel">
          <div className="stats" style={{ marginBottom: 8 }}>
            <div className="stat"><b data-testid="rev-month">{eur(r.monthCents)}</b><span>{t("admin.rev.perMonth")}</span></div>
            <div className="stat"><b>{eur(r.yearCents)}</b><span>{t("admin.rev.perYear")}</span></div>
            <div className="stat"><b>{eur(r.gmvCents)}</b><span>{t("admin.rev.gmv")}</span></div>
          </div>
          <div className="bars">
            {rows.map(([label, v]) => (
              <div className="bar" key={label}>
                <span>{label}</span>
                <i style={{ width: `${((v / max) * 100).toFixed(1)}%`, minWidth: v ? 4 : 0 }} />
                <em>{eur(v)}</em>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="panel">
        <h2>{t("admin.rev.realized")}</h2>
        <p data-testid="rev-realized">
          {t(rz.paidJobs === 1 ? "admin.rev.realized1" : "admin.rev.realizedN", {
            n: rz.paidJobs, gmv: eur(rz.gmvCents), commission: eur(rz.commissionCents), fee: eur(rz.clientFeeCents),
          })}
        </p>
        <p className="note">{t("admin.rev.realizedNote")}</p>
      </div>
    </>
  );
}
