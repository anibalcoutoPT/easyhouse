import Link from "next/link";
import { getLocale, getT } from "@/lib/i18n";
import { listMaintenance } from "@/lib/services/data";
import { CategoryIcon } from "@/components/services/bits";
import { ScheduleButton } from "./ScheduleButton";
import { getCatalog } from "@/lib/catalog";

// /servicos/cliente/manutencao — V.serv_cliente_casa
export default async function Page() {
  const [t, locale, items] = await Promise.all([getT(), getLocale(), listMaintenance()]);
  const cat = await getCatalog();
  const month = (d: string) => {
    const s = new Date(`${d}T12:00:00Z`).toLocaleDateString(locale === "en" ? "en-GB" : "pt-PT", { month: "long", year: "numeric" }).replace(" de ", " ");
    return s.charAt(0).toUpperCase() + s.slice(1);
  };

  return (
    <>
      <h1>{t("tab.services.client.manutencao")}</h1>
      <p className="sub">{t("services.maintIntro")}</p>
      <div className="list">
        {items.map((m) => {
          const title = t(`maint.${m.title_key}`);
          return (
            <div className="item" key={m.id}>
              <div className="row" style={{ flex: "1 1 300px", flexWrap: "nowrap" }}>
                <div className="cat" style={{ minHeight: 0, padding: 8, border: 0, background: "var(--pan)" }}>
                  <CategoryIcon category={m.category_key} />
                </div>
                <div className="tx">
                  <b>{title}</b>
                  <div className="meta">{month(m.due_month)} · {cat.label("service_categories", m.category_key)}</div>
                </div>
              </div>
              {m.status === "to_schedule" ? (
                <ScheduleButton id={m.id} category={m.category_key} title={title} />
              ) : m.status === "done" ? (
                <span className="bd eco">{t("services.maint.done")}</span>
              ) : m.status === "booked" ? (
                <span className="bd ver">{t("services.maint.booked")}</span>
              ) : (
                <span className="bd">{t("services.maint.reminder")}</span>
              )}
            </div>
          );
        })}
        {!items.length && <p className="meta">{t("services.maint.empty")}</p>}
      </div>
      <div className="panel" style={{ marginTop: 16 }}>
        <h2>{t("services.builtWithUs")}</h2>
        <p className="meta">{t("services.builtWithUsBody")}</p>
        <Link className="btn ghost" href="/construir">{t("services.seeBuild")}</Link>
      </div>
    </>
  );
}
