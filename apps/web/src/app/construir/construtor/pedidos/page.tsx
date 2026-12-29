import { getBuildCatalog, getMyBuilder, listQuoteRequests } from "@/lib/build/data";
import { getLocale, getT } from "@/lib/i18n";
import { budgetLabel, eur, fdate, solutionLabel, typologyLabel } from "@/lib/build/labels";
import { EmptyState } from "@/components/ui/EmptyState";
import { QuoteForm } from "./QuoteForm";
import { getCatalog } from "@/lib/catalog";

// /construir/construtor/pedidos — V.casa_construtor_recebidos + orcForm (orçamento normalizado de 20 capítulos).
export default async function Page() {
  const [t, locale, builder, catalog] = await Promise.all([getT(), getLocale(), getMyBuilder(), getBuildCatalog()]);
  const cat = await getCatalog();
  if (!builder) return <EmptyState icon="user" title={t("build.noBuilder")} body={t("build.noBuilderBody")} />;
  const requests = await listQuoteRequests({ builderId: builder.id });
  // Sugestão de valores como no protótipo: €/m² mínimo do construtor + 100 €.
  const suggestM2 = builder.price_min_m2_cents + 10_000;
  return (
    <>
      <h1>{t("tab.build.builder.pedidos")}</h1>
      <p className="sub">{t("build.received.sub")}</p>
      <div className="list">
        {requests.length ? requests.map((r) => (
          <div className="item" key={r.id} data-testid="received-request" data-ref={r.ref}>
            <div className="tx">
              <b>{r.ref} · {typologyLabel(cat, r.typology)} {solutionLabel(cat, r.solution)}, {r.area_m2} m²</b>
              <div className="meta">{r.district} · {budgetLabel(t, locale, r.budget_min_cents, r.budget_max_cents)} · {fdate(r.created_at)}</div>
            </div>
            {r.status === "sent" ? (
              <QuoteForm
                request={{ id: r.id, ref: r.ref, title: `${typologyLabel(cat, r.typology)} ${solutionLabel(cat, r.solution)}, ${r.area_m2} m²`, area: r.area_m2 }}
                chapters={catalog.chapters}
                suggestM2Cents={suggestM2}
              />
            ) : (
              <span className={`bd ${r.status === "accepted" ? "eco" : "cg"}`}>
                {r.status === "accepted"
                  ? t("build.received.accepted", { total: eur(r.quote?.total_turnkey_cents ?? 0, locale) })
                  : t("build.received.sent", { total: eur(r.quote?.total_turnkey_cents ?? 0, locale) })}
              </span>
            )}
          </div>
        )) : <p className="meta">{t("build.received.empty")}</p>}
      </div>
    </>
  );
}
