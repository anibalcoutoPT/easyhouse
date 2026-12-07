import { getLocale, getT } from "@/lib/i18n";
import { requireAreaAdmin } from "@/lib/admin/guard";
import { listBuildSupportCases } from "@/lib/admin/build";
import { whenLabel } from "@/lib/admin/when";
import { resolveSupportCase } from "../actions";
import { ActionButtons } from "../ActionButtons";

// V.casa_admin_casos: casos do assistente, do SOS Obra e de pedidos de contacto → Marcar resolvido.
export default async function Page() {
  await requireAreaAdmin("build");
  const [t, locale, cases] = await Promise.all([getT(), getLocale(), listBuildSupportCases()]);
  const now = new Date();
  return (
    <>
      <h1>{t("admin.build.cases.title")}</h1>
      <p className="sub">{t("admin.build.cases.sub")}</p>
      <div className="list">
        {cases.length ? cases.map((c) => (
          <div className="item" key={c.id} data-testid="support-case" data-ref={c.ref}>
            <div className="tx">
              <b>{c.ref} · {t(`admin.build.cases.origin.${c.origin}`)}</b>{c.who ? ` · ${c.who}` : ""}
              <div>{c.body}</div>
              {c.due_at && (
                <div className="meta">
                  {t(new Date(c.due_at) < now ? "admin.build.cases.slaLate" : "admin.build.cases.sla", { when: whenLabel(t, locale, c.due_at, now) })}
                </div>
              )}
            </div>
            {c.status === "open"
              ? <ActionButtons buttons={[{ label: t("admin.build.cases.resolve"), className: "btn", toast: t("admin.build.cases.toast"),
                  action: resolveSupportCase.bind(null, c.id) }]} />
              : <span className="bd eco">{t("admin.build.cases.resolved")}</span>}
          </div>
        )) : <div className="item"><span className="meta">{t("admin.build.cases.empty")}</span></div>}
      </div>
    </>
  );
}
