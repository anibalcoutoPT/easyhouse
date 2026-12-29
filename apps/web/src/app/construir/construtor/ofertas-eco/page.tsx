import { getLocale, getT } from "@/lib/i18n";
import { getMyBuilder, listMyEcoOffers } from "@/lib/build/data";
import { num, solutionLabel } from "@/lib/build/labels";
import { EmptyState } from "@/components/ui/EmptyState";
import { EcoForm } from "./EcoForm";
import { getCatalog } from "@/lib/catalog";

// /construir/construtor/ofertas-eco — V.casa_construtor_ofertas. A validação (selo) é feita pela
// administração de Construir (Etapa 6).
export default async function Page() {
  const [t, locale, builder] = await Promise.all([getT(), getLocale(), getMyBuilder()]);
  const cat = await getCatalog();
  if (!builder) return <EmptyState icon="user" title={t("build.noBuilder")} body={t("build.noBuilderBody")} />;
  const offers = await listMyEcoOffers(builder.id);
  return (
    <>
      <h1>{t("tab.build.builder.ofertas-eco")}</h1>
      <p className="sub">{t("build.eco.sub")}</p>
      <div className="list" style={{ marginBottom: 18 }}>
        {offers.length ? offers.map((o) => (
          <div className="item" key={o.id} data-testid="eco-offer">
            <div className="tx">
              <b>{o.ref} · {solutionLabel(cat, o.solution)}, {o.typologies}</b>
              <div className="meta">{t("build.eco.priceTurnkey", { price: num(o.price_m2_cents, locale) })}</div>
            </div>
            <span className={`bd ${o.status === "approved" ? "eco" : o.status === "rejected" ? "bad" : "warn"}`}>
              {o.status === "approved" ? t("build.eco.seal", { level: t(`build.ecoLevel.${o.level ?? "eco"}`) }) : t(`build.ecoStatus.${o.status}`)}
            </span>
          </div>
        )) : <p className="meta">{t("build.eco.empty")}</p>}
      </div>
      <EcoForm solutions={builder.solutions} />
    </>
  );
}
