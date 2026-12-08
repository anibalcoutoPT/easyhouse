"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { parseEurToCents } from "@easyhouse/shared";
import { useT } from "@/lib/i18n-client";
import { useToast } from "@/components/ui/Toast";
import { saveProPrice } from "@/app/admin/actions";

// Direção: preço mensal do Plano Pro (settings.plans.proMonthlyCents). Vale para os próximos Checkouts.
export function ProPrice({ cents }: { cents: number }) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [v, setV] = useState((cents / 100).toFixed(2).replace(".", ","));
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="row" style={{ alignItems: "end" }}>
      <label className="f">{t("admin.pro.price")}<input inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} style={{ width: 110 }} /></label>
      <button className="btn ghost" type="button" disabled={pending} onClick={() => start(async () => {
        const c = parseEurToCents(v);
        if (!c) return setError(t("site.err.value"));
        const r = await saveProPrice(c);
        if (!r.ok) return setError(t(r.error as `${string}.${string}`));
        setError("");
        toast(t("admin.pro.priceSaved"));
        router.refresh();
      })}>{t("common.save")}</button>
      <span className="err">{error}</span>
    </div>
  );
}
