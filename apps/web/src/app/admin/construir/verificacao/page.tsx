import { BUILD_SLA, slaState } from "@easyhouse/shared";
import { getLocale, getT } from "@/lib/i18n";
import { requireAreaAdmin } from "@/lib/admin/guard";
import { listPendingBuilders } from "@/lib/admin/build";
import { whenLabel } from "@/lib/admin/when";
import { fdate, solutionsLabel } from "@/lib/build/labels";
import { VerifyBuilder } from "./VerifyBuilder";
import { getCatalog } from "@/lib/catalog";

// V.casa_admin_verificacao: fila de construtores (SLA de 3 dias úteis) com a checklist IMPIC, seguro, NIF e chamada.
export default async function Page() {
  await requireAreaAdmin("build");
  const [t, locale, builders] = await Promise.all([getT(), getLocale(), listPendingBuilders()]);
  const cat = await getCatalog();
  return (
    <>
      <h1>{t("admin.build.verify.title")}</h1>
      <p className="sub">{t("admin.build.verify.sub")}</p>
      <div className="list">
        {builders.length ? builders.map((b) => {
          const sla = slaState(b.verification_requested_at, { businessDays: BUILD_SLA.builderVerificationBusinessDays });
          const when = whenLabel(t, locale, sla.dueAt);
          return (
            <div className="panel" key={b.id} data-testid="pending-builder" data-name={b.trading_name}>
              <h2>{b.trading_name}</h2>
              <p className="meta">{b.municipality} · {solutionsLabel(cat, b.solutions)}</p>
              <p className="meta">
                {b.nif ? t("admin.build.verify.nif", { nif: b.nif }) : t("admin.build.verify.noNif")}
                {b.docs.map((d) => (
                  <span key={d.type}>
                    {" · "}{t("admin.build.verify.doc", { doc: cat.label("document_types", d.type), number: d.number ?? "—" })}
                    {d.valid_until ? ` (${t("admin.build.verify.docValid", { date: fdate(d.valid_until) })})` : ""}
                  </span>
                ))}
              </p>
              <p><span className={`bd ${sla.overdue ? "warn" : ""}`}>
                {t(sla.overdue ? "admin.build.sla.overdue" : "admin.build.sla.due", { when })}
              </span></p>
              <VerifyBuilder id={b.id} />
            </div>
          );
        }) : <p className="meta">{t("admin.build.verify.empty")}</p>}
      </div>
    </>
  );
}
