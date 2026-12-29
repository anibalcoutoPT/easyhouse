"use client";
import { useState, useTransition } from "react";
import { useT } from "@/lib/i18n-client";
import { solutionLabel } from "@/lib/build/labels";
import { useToast } from "@/components/ui/Toast";
import { submitEcoOffer } from "@/app/construir/actions";
import { useCatalog } from "@/lib/catalog-client";

// Nova oferta ECO (ecoSub): só com os 3 requisitos cumpridos.
export function EcoForm({ solutions }: { solutions: string[] }) {
  const t = useT();
  const cat = useCatalog();
  const toast = useToast();
  const [solution, setSolution] = useState(solutions[0] ?? "");
  const [typologies, setTypologies] = useState("");
  const [price, setPrice] = useState("");
  const [checks, setChecks] = useState({ precert: false, checklist: false, materials: false });
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  return (
    <div className="panel">
      <h2>{t("build.eco.new")}</h2>
      <div className="row" style={{ alignItems: "end" }}>
        <label className="f">
          {t("build.solution")}
          <select value={solution} onChange={(e) => setSolution(e.target.value)}>
            {solutions.map((s) => <option key={s} value={s}>{solutionLabel(cat, s)}</option>)}
          </select>
        </label>
        <label className="f">{t("build.eco.typologies")}<input type="text" value={typologies} placeholder={t("build.eco.typologiesPh")} onChange={(e) => setTypologies(e.target.value)} /></label>
        <label className="f">{t("build.eco.price")}<input type="number" min={1} value={price} onChange={(e) => setPrice(e.target.value)} /></label>
      </div>
      <div className="cl">
        {(Object.keys(checks) as (keyof typeof checks)[]).map((k) => (
          <label key={k}>
            <input type="checkbox" checked={checks[k]} onChange={(e) => setChecks({ ...checks, [k]: e.target.checked })} />
            {" "}{t(`build.eco.req.${k}`)}
          </label>
        ))}
      </div>
      <button className="btn eco" type="button" disabled={pending}
        onClick={() => start(async () => {
          setError("");
          if (!Object.values(checks).every(Boolean)) return setError(t("build.err.ecoRequirements"));
          if (!typologies.trim() || !(Number(price) > 0)) return setError(t("build.err.invalid"));
          const res = await submitEcoOffer({ solution, typologies, priceEur: Number(price), ...checks });
          if (!res.ok) return setError(t(res.error as `${string}.${string}`));
          setTypologies("");
          setPrice("");
          setChecks({ precert: false, checklist: false, materials: false });
          toast(t("build.toast.ecoSubmitted", { ref: res.ref }));
        })}>
        {t("build.eco.submit")}
      </button>{" "}
      <span className="err" role="alert">{error}</span>
    </div>
  );
}
