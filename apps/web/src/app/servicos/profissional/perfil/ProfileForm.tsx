"use client";
import { useState, useTransition } from "react";
import { PRICE_FACTORS } from "@easyhouse/shared";
import { useT } from "@/lib/i18n-client";
import { useToast } from "@/components/ui/Toast";
import { saveProfessionalProfile } from "@/app/servicos/actions";

/** Perfil e preços (ppSave): €/h, deslocação, urgências hoje, ajuste aos preços fechados. */
export function ProfileForm({ hourly, callout, urgent, factor }: { hourly: number; callout: number; urgent: boolean; factor: number }) {
  const t = useT();
  const toast = useToast();
  const [h, setH] = useState(String(hourly / 100));
  const [d, setD] = useState(String(callout / 100));
  const [u, setU] = useState(urgent);
  const [f, setF] = useState(factor);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const FACTOR_LABEL: Record<number, string> = { 0.9: "services.factor.below", 1: "services.factor.reference", 1.1: "services.factor.above" };

  return (
    <div className="panel">
      <div className="row" style={{ alignItems: "end" }}>
        <label className="f">
          {t("services.hourlyEur")}
          <input type="number" min="0" step="1" value={h} onChange={(e) => setH(e.target.value)} />
        </label>
        <label className="f">
          {t("services.calloutEur")}
          <input type="number" min="0" step="1" value={d} onChange={(e) => setD(e.target.value)} />
        </label>
      </div>
      <label className="tog" style={{ marginTop: 8 }}>
        <input type="checkbox" checked={u} onChange={(e) => setU(e.target.checked)} /> {t("services.acceptUrgent")}
      </label>
      <label className="f">
        {t("services.priceAdjust")}
        <select value={f} onChange={(e) => setF(Number(e.target.value))}>
          {PRICE_FACTORS.map((v) => <option key={v} value={v}>{t(FACTOR_LABEL[v] as `${string}.${string}`)}</option>)}
        </select>
      </label>
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn" type="button" disabled={pending}
          onClick={() => start(async () => {
            setError("");
            const res = await saveProfessionalProfile({ hourlyEur: Number(h), calloutEur: Number(d), acceptsEmergencies: u, priceFactor: f });
            if (!res.ok) setError(t(res.error as `${string}.${string}`));
            else toast(t("services.toast.profileSaved"));
          })}>
          {t("services.save")}
        </button>
        <span className="err" role="alert">{error}</span>
      </div>
    </div>
  );
}
