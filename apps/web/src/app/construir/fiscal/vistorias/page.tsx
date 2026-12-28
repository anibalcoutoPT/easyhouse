import { INSPECTION_VISIT_BUSINESS_DAYS, stageAmount } from "@easyhouse/shared";
import { getLocale, getT } from "@/lib/i18n";
import { listPendingInspections } from "@/lib/build/casa";
import { eur, fdate } from "@/lib/build/labels";
import { InspectionForm } from "./InspectionForm";
import { getCatalog } from "@/lib/catalog";

// /construir/fiscal/vistorias — V.casa_fiscal_vistorias
export default async function Page() {
  const [t, locale, pending] = await Promise.all([getT(), getLocale(), listPendingInspections()]);
  const cat = await getCatalog();
  return (
    <>
      <h1>{t("build.insp.title")}</h1>
      <p className="sub">{t("build.insp.sub", { days: INSPECTION_VISIT_BUSINESS_DAYS, h: 24 })}</p>
      {pending.length ? pending.map((i) => (
        <div key={i.id} style={{ marginBottom: 18 }} data-testid="inspection">
          <InspectionForm
            inspectionId={i.id}
            projectId={i.project.id}
            ord={i.stage.ord}
            items={i.checklist_keys}
            stageName={cat.label("cg_stages", i.stage.name_key)}
            meta={`${i.project.title} · ${i.project.municipality}, ${i.project.district} · ${i.project.builder} · ${t("build.insp.visitBy", { date: fdate(i.visit_due_at) })}`}
            release={eur(stageAmount(i.project.contract_value_cents, i.stage.pct), locale)}
          />
        </div>
      )) : <p className="meta">{t("build.insp.none")}</p>}
    </>
  );
}
