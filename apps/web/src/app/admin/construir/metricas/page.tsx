import { getT } from "@/lib/i18n";
import { requireAreaAdmin } from "@/lib/admin/guard";
import { getBuildMetrics } from "@/lib/admin/build";

// V.casa_admin_metricas: números reais da BD (o protótipo dizia "Dados de exemplo").
export default async function Page() {
  await requireAreaAdmin("build");
  const [t, m] = await Promise.all([getT(), getBuildMetrics()]);
  const max = Math.max(1, ...m.byDistrict.map((d) => d.count));
  return (
    <>
      <h1>{t("admin.build.metrics.title")}</h1>
      <p className="sub">{t("admin.build.metrics.sub")}</p>
      <div className="stats">
        <div className="stat"><b data-testid="metric-verified">{m.verified}</b><span>{t("admin.build.metrics.verified")}</span></div>
        <div className="stat"><b data-testid="metric-eco">{m.eco}</b><span>{t("admin.build.metrics.eco")}</span></div>
        <div className="stat"><b>{m.families}</b><span>{t("admin.build.metrics.families")}</span></div>
        <div className="stat"><b data-testid="metric-open-cases">{m.openCases}</b><span>{t("admin.build.metrics.openCases")}</span></div>
      </div>
      <div className="panel">
        <h2>{t("admin.build.metrics.byDistrict")}</h2>
        <div className="bars">
          {m.byDistrict.map((d) => (
            <div className="bar" key={d.district}>
              <span>{d.district}</span>
              <i style={{ width: `${(d.count / max) * 100}%`, minWidth: d.count ? 4 : 0 }} />
              <em>{d.count}</em>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
