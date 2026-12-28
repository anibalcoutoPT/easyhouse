"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useT } from "@/lib/i18n-client";
import { useToast } from "@/components/ui/Toast";
import { Stars } from "@/components/services/bits";
import { eur } from "@/lib/services/labels";
import { createBooking } from "@/app/servicos/actions";
import type { ServicesCatalog, ProfessionalCard } from "@/lib/services/data";
import { useCatalog } from "@/lib/catalog-client";

// V.serv_cliente_urgencia: tipo de urgência → o que fazer já → quem pode ir agora → Chamar agora.
export function UrgencyView({ urgencies, pros }: { urgencies: ServicesCatalog["urgencies"]; pros: ProfessionalCard[] }) {
  const t = useT();
  const cat = useCatalog();
  const locale = useLocale();
  const router = useRouter();
  const toast = useToast();
  const [type, setType] = useState(urgencies[0]?.key ?? "");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const category = urgencies.find((u) => u.key === type)?.category_key;
  const list = pros
    .filter((p) => p.status === "active" && p.accepts_emergencies && p.category_key === category)
    .sort((a, b) => (a.response_minutes ?? 999) - (b.response_minutes ?? 999));

  const call = (p: ProfessionalCard) =>
    start(async () => {
      setError("");
      const res = await createBooking({ professionalId: p.id, kind: "urgent", urgencyKey: type, description: t("services.urgentDescription") });
      if (!res.ok) {
        setError(t(res.error as `${string}.${string}`));
        return;
      }
      toast(t("services.toast.urgentCalled", { name: p.name }));
      router.push("/servicos/cliente/servicos");
    });

  return (
    <>
      <h1>{t("services.urgentTitlePage")}</h1>
      <p className="sub">{t("services.urgentIntro")}</p>
      <div className="chips" role="group" aria-label={t("services.urgentTypesAria")}>
        {urgencies.map((u) => (
          <button key={u.key} className="chip" type="button" aria-pressed={u.key === type} onClick={() => setType(u.key)}>
            {cat.label("urgency_types", u.key)}
          </button>
        ))}
      </div>
      <div className="urg">
        <h2>{t("services.whileYouWait")}</h2>
        <ol style={{ margin: 0, paddingLeft: 20 }}>
          {[1, 2, 3].map((i) => <li key={i}>{cat.text("urgency_types", type, `tip${i}`)}</li>)}
        </ol>
        <p className="note" style={{ marginTop: 8 }}>{t("services.call112")}</p>
      </div>
      <h2>{t("services.availableNow")}</h2>
      <div className="list">
        {list.map((p) => (
          <div className="item" key={p.id}>
            <div className="tx">
              <b>{p.name}</b> <Stars rating={p.rating} locale={locale} t={t} />
              <div className="meta">
                {t("services.urgentMeta", {
                  place: p.municipality,
                  min: (p.response_minutes ?? 30) + 25,
                  hour: eur(p.hourly_rate_cents, locale),
                  callout: eur(p.callout_cents, locale),
                })}
              </div>
            </div>
            <button className="btn" type="button" disabled={pending} onClick={() => call(p)}>{t("services.callNow")}</button>
          </div>
        ))}
        {!list.length && <p className="meta">{t("services.nobodyNow")}</p>}
      </div>
      <span className="err" role="alert">{error}</span>
    </>
  );
}
