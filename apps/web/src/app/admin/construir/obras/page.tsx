import { getT } from "@/lib/i18n";
import { requireAreaAdmin } from "@/lib/admin/guard";
import { listWorksHealth } from "@/lib/admin/build";
import { Light, fmtPct } from "@/components/site/bits";
import { getCatalog } from "@/lib/catalog";

// /admin/construir/obras — todas as obras EasyHouse ordenadas por risco (ecrã 12). Só indicadores e percentagens:
// nunca faturas nem custos linha a linha (admin_works_health). As obras externas dos construtores Pro não aparecem.
export default async function Page() {
  await requireAreaAdmin("build");
  const [t, works] = await Promise.all([getT(), listWorksHealth()]);
  const cat = await getCatalog();
  return (
    <>
      <h1>{t("admin.works.title")}</h1>
      <p className="sub">{t("admin.works.sub")}</p>
      <div className="scroll">
        <table data-testid="admin-works">
          <thead>
            <tr>
              <th>{t("admin.works.col.light")}</th>
              <th>{t("admin.works.col.builder")}</th>
              <th>{t("admin.works.col.family")}</th>
              <th>{t("admin.works.col.stage")}</th>
              <th className="n">{t("admin.works.col.delay")}</th>
              <th className="n">{t("admin.works.col.deviation")}</th>
              <th className="n">{t("admin.works.col.extras")}</th>
              <th className="n">{t("admin.works.col.problems")}</th>
            </tr>
          </thead>
          <tbody>
            {works.map((w) => (
              <tr key={w.work_id} data-testid="admin-work" data-family={w.family_name}>
                <td><Light light={w.light} t={t} /></td>
                <td>{w.builder_name}</td>
                <td>{w.family_name}<div className="meta">{w.title}</div></td>
                <td>{w.stage_name_key ? `${w.stage_ord}. ${cat.label("cg_stages", w.stage_name_key)}` : t("admin.works.done")}<div className="meta">{t("site.progress", { pct: w.progress_pct })}</div></td>
                <td className="n" data-testid="admin-work-delay">{w.delay_days > 0 ? t("admin.works.days", { n: w.delay_days }) : "0"}</td>
                <td className="n" data-testid="admin-work-deviation">{fmtPct(w.deviation_pct)}</td>
                <td className="n">{w.pending_change_orders}</td>
                <td className="n">{w.open_problems}</td>
              </tr>
            ))}
            {works.length === 0 && <tr><td colSpan={8} className="meta">{t("admin.works.none")}</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="note" style={{ marginTop: 10 }}>{t("admin.works.note")}</p>
    </>
  );
}
