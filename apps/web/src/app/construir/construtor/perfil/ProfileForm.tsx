"use client";
import { useState, useTransition } from "react";
import { useT } from "@/lib/i18n-client";
import { useToast } from "@/components/ui/Toast";
import { saveBuilderProfile } from "@/app/construir/actions";

// perfilSave: próxima data de início, obras em curso, equipa, €/m² mínimo e máximo.
export function ProfileForm(props: { nextStart: string; ongoing: number; team: number; minEur: number; maxEur: number }) {
  const t = useT();
  const toast = useToast();
  const [v, setV] = useState({
    nextStart: props.nextStart, ongoing: String(props.ongoing), team: String(props.team),
    minEur: String(props.minEur), maxEur: String(props.maxEur),
  });
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const field = (k: keyof typeof v) => ({ value: v[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value }) });
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Lisbon" });

  return (
    <div className="panel">
      <div className="row" style={{ alignItems: "end" }}>
        <label className="f">{t("build.nextStart")}<input type="date" min={today} {...field("nextStart")} /></label>
        <label className="f">{t("build.ongoingWorks")}<input type="number" min={0} {...field("ongoing")} /></label>
        <label className="f">{t("build.profileForm.team")}<input type="number" min={1} {...field("team")} /></label>
      </div>
      <div className="row" style={{ alignItems: "end", marginTop: 10 }}>
        <label className="f">{t("build.profileForm.min")}<input type="number" min={1} {...field("minEur")} /></label>
        <label className="f">{t("build.profileForm.max")}<input type="number" min={1} {...field("maxEur")} /></label>
      </div>
      <div className="row" style={{ marginTop: 14 }}>
        <button className="btn" type="button" disabled={pending}
          onClick={() => start(async () => {
            setError("");
            if (!(Number(v.minEur) < Number(v.maxEur))) return setError(t("build.err.minMax"));
            if (!v.nextStart || v.nextStart < today) return setError(t("build.err.pastDate"));
            const res = await saveBuilderProfile({ nextStart: v.nextStart, ongoing: Number(v.ongoing), team: Number(v.team), minEur: Number(v.minEur), maxEur: Number(v.maxEur) });
            if (!res.ok) return setError(t(res.error as `${string}.${string}`));
            toast(t("build.toast.profileSaved"));
          })}>
          {t("build.save")}
        </button>
        <span className="err" role="alert">{error}</span>
      </div>
    </div>
  );
}
