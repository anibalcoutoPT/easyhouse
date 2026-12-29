import { getT } from "@/lib/i18n";
import { listInspectorReports } from "@/lib/build/casa";
import { fdate } from "@/lib/build/labels";
import { getCatalog } from "@/lib/catalog";

// /construir/fiscal/relatorios — V.casa_fiscal_historico: relatórios emitidos.
export default async function Page() {
  const [t, reports] = await Promise.all([getT(), listInspectorReports()]);
  const cat = await getCatalog();
  return (
    <>
      <h1>{t("build.reports.title")}</h1>
      <div className="list">
        {reports.map((r) => (
          <div className="item" key={r.id} data-testid="report">
            <div className="tx">
              <b>{cat.label("cg_stages", r.stage_key)}</b> · {fdate(r.decided_at)} · {r.inspector_name}
              <div className="meta">{r.assessment}</div>
            </div>
            <span className={`bd ${r.status === "approved" ? "eco" : "bad"}`}>
              {t(r.status === "approved" ? "build.reports.approved" : "build.reports.corrections")}
            </span>
          </div>
        ))}
      </div>
      {!reports.length && <p className="meta">{t("build.reports.none")}</p>}
    </>
  );
}
