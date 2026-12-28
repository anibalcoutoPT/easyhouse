import { getT, getLocale } from "@/lib/i18n";
import { getServicesMetrics } from "@/lib/admin/data";
import { getCatalog } from "@/lib/catalog";

// V.serv_admin_metricas: números reais da BD (o protótipo dizia "Dados de exemplo").
export default async function Page() {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const cat = await getCatalog();
  const m = await getServicesMetrics();
  const max = Math.max(1, ...m.byCategory.map((c) => c.count));
  return (
    <>
      <h1>{t("admin.metrics.title")}</h1>
      <p className="sub">{t("admin.metrics.sub")}</p>
      <div className="stats">
        <div className="stat"><b>{m.activeProfessionals}</b><span>{t("admin.metrics.active")}</span></div>
        <div className="stat"><b>{m.bookings}</b><span>{t("admin.metrics.bookings")}</span></div>
        <div className="stat"><b>{m.avgRating.toLocaleString(locale === "en" ? "en-GB" : "pt-PT", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</b><span>{t("admin.metrics.rating")}</span></div>
        <div className="stat"><b>{m.openComplaints}</b><span>{t("admin.metrics.complaints")}</span></div>
      </div>
      <div className="panel">
        <h2>{t("admin.metrics.byCategory")}</h2>
        <div className="bars">
          {m.byCategory.map((c) => (
            <div className="bar" key={c.key}>
              <span>{cat.label("service_categories", c.key)}</span>
              <i style={{ width: `${(c.count / max) * 100}%`, minWidth: c.count ? 4 : 0 }} />
              <em>{c.count}</em>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
