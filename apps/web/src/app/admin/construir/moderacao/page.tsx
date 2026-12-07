import { BUILD_SLA, slaState } from "@easyhouse/shared";
import { getLocale, getT } from "@/lib/i18n";
import { requireAreaAdmin } from "@/lib/admin/guard";
import { listReviewReports } from "@/lib/admin/build";
import { whenLabel } from "@/lib/admin/when";
import { decideReviewReport } from "../actions";
import { ActionButtons } from "../ActionButtons";

// V.casa_admin_moderacao: denúncias de avaliações, decididas em 48 h → Manter | Remover avaliação.
export default async function Page() {
  await requireAreaAdmin("build");
  const [t, locale, reports] = await Promise.all([getT(), getLocale(), listReviewReports()]);
  return (
    <>
      <h1>{t("admin.build.mod.title")}</h1>
      <p className="sub">{t("admin.build.mod.sub")}</p>
      <div className="list">
        {reports.length ? reports.map((d) => {
          const sla = slaState(d.created_at, { hours: BUILD_SLA.reviewReportHours });
          return (
            <div className="item" key={d.id} data-testid="review-report" data-ref={d.ref}>
              <div className="tx">
                <b>{d.ref} · {t(d.stars === 1 ? "admin.build.mod.target1" : "admin.build.mod.targetN", { n: d.stars, builder: d.builder })}</b>
                {d.body && <div>{t("admin.build.mod.review", { body: d.body, author: d.author ?? t("build.verifiedFamily") })}</div>}
                <div className="meta">{d.reason}</div>
                {d.status === "open" && (
                  <div className="meta">
                    {t(sla.overdue ? "admin.build.sla.overdue" : "admin.build.sla.due", { when: whenLabel(t, locale, sla.dueAt) })}
                  </div>
                )}
              </div>
              {d.status === "open"
                ? <ActionButtons buttons={[
                    { label: t("admin.build.mod.keep"), className: "btn ghost", toast: t("admin.build.mod.toastKept"),
                      action: decideReviewReport.bind(null, d.id, "keep") },
                    { label: t("admin.build.mod.remove"), className: "btn", toast: t("admin.build.mod.toastRemoved"),
                      action: decideReviewReport.bind(null, d.id, "remove") },
                  ]} />
                : <span className="bd">{t(d.status === "kept" ? "admin.build.mod.kept" : "admin.build.mod.removed")}</span>}
            </div>
          );
        }) : <div className="item"><span className="meta">{t("admin.build.mod.empty")}</span></div>}
      </div>
    </>
  );
}
