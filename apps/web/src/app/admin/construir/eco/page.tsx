import { BUILD_SLA, slaState } from "@easyhouse/shared";
import { getLocale, getT } from "@/lib/i18n";
import { requireAreaAdmin } from "@/lib/admin/guard";
import { listPendingEcoOffers } from "@/lib/admin/build";
import { whenLabel } from "@/lib/admin/when";
import { num, solutionLabel } from "@/lib/build/labels";
import { decideEcoOffer } from "../actions";
import { ActionButtons } from "../ActionButtons";
import { getCatalog } from "@/lib/catalog";

// V.casa_admin_ecoval: ofertas ECO por validar (SLA de 5 dias úteis, perito energético) → Atribuir ECO | ECO+ | Rejeitar.
export default async function Page() {
  await requireAreaAdmin("build");
  const [t, locale, offers] = await Promise.all([getT(), getLocale(), listPendingEcoOffers()]);
  const cat = await getCatalog();
  return (
    <>
      <h1>{t("admin.build.eco.title")}</h1>
      <p className="sub">{t("admin.build.eco.sub")}</p>
      <div className="list">
        {offers.length ? offers.map((o) => {
          const sla = slaState(o.created_at, { businessDays: BUILD_SLA.ecoValidationBusinessDays });
          const when = whenLabel(t, locale, sla.dueAt);
          return (
            <div className="panel" key={o.id} data-testid="eco-offer" data-ref={o.ref}>
              <h2>{o.ref} · {o.builder}</h2>
              <p className="meta">
                {t("admin.build.eco.meta", { solution: solutionLabel(cat, o.solution), typologies: o.typologies, price: num(o.price_m2_cents, locale) })}
                {" · "}{t(o.has_precert ? "admin.build.eco.precert" : "admin.build.eco.noPrecert")}
              </p>
              <p><span className={`bd ${sla.overdue ? "warn" : ""}`}>
                {t(sla.overdue ? "admin.build.sla.overdue" : "admin.build.sla.due", { when })}
              </span></p>
              <ActionButtons buttons={[
                { label: t("admin.build.eco.give"), className: "btn eco", toast: t("admin.build.eco.toastLevel", { level: t("build.ecoLevel.eco") }),
                  action: decideEcoOffer.bind(null, o.id, "eco") },
                { label: t("admin.build.eco.givePlus"), className: "btn eco", toast: t("admin.build.eco.toastLevel", { level: t("build.ecoLevel.eco_plus") }),
                  action: decideEcoOffer.bind(null, o.id, "eco_plus") },
                { label: t("admin.build.eco.reject"), className: "btn ghost", toast: t("admin.build.eco.toastRejected"),
                  action: decideEcoOffer.bind(null, o.id, "reject") },
              ]} />
            </div>
          );
        }) : <p className="meta">{t("admin.build.eco.empty")}</p>}
      </div>
    </>
  );
}
