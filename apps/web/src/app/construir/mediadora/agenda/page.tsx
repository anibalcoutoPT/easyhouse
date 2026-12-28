import { getLocale, getT } from "@/lib/i18n";
import { getMediatorAgenda } from "@/lib/build/casa";
import { dayMonth, hourMinute } from "@/lib/build/labels";
import { getCatalog } from "@/lib/catalog";

// /construir/mediadora/agenda — V.casa_mediador_agenda: chamadas, visitas e vistorias.
export default async function Page() {
  const [t, locale, items] = await Promise.all([getT(), getLocale(), getMediatorAgenda()]);
  const cat = await getCatalog();
  return (
    <>
      <h1>{t("build.agenda.title")}</h1>
      <p className="sub">{t("build.agenda.sub")}</p>
      <div className="list">
        {items.map((a) => (
          <div className="item" key={`${a.kind}-${a.id}`} data-testid="agenda-item">
            <div className="tx">
              <b>{dayMonth(a.at, locale)}, {hourMinute(a.at, locale)}</b> · {a.family}
              <div className="meta">
                {a.kind === "inspection"
                  ? t("build.agenda.inspection", { n: a.stageOrd ?? "", stage: cat.label("cg_stages", a.stageKey) })
                  : a.subject}
              </div>
            </div>
            {a.kind === "inspection" && <span className="bd warn">{t("build.agenda.inspectionBadge")}</span>}
          </div>
        ))}
      </div>
      {!items.length && <p className="meta">{t("build.agenda.empty")}</p>}
    </>
  );
}
