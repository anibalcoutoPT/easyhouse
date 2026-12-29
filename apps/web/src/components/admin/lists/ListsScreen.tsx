import Link from "next/link";
import { AREA_SLUG, type Area } from "@easyhouse/shared";
import { getT } from "@/lib/i18n";
import { getAccess } from "@/lib/access";
import { requireAreaAdmin } from "@/lib/admin/guard";
import { LIST_AREAS, getActiveLanguages, getAdminList, listAdminLists } from "@/lib/admin/catalog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListEditor, Suggestions } from "./ListEditor";
import { ImportTerritory } from "./ImportTerritory";

// Backoffice "Listas" (mockup 12), em /admin/construir/listas e /admin/servicos/listas.
// Papel verificado NO SERVIDOR (requireAreaAdmin + layout); cada admin vê as listas que gere, a Direção vê todas
// (catalog_admin_lists e RLS). Coluna da esquerda: procurar + listas agrupadas por área, com contagens.

const KIND_TONE = { editable: "", rules: "cg", imported: "ver" } as const;

export async function ListsScreen({ area, sp }: { area: Area; sp: { l?: string; q?: string } }) {
  await requireAreaAdmin(area);
  const [t, me, lists, langs] = await Promise.all([getT(), getAccess(), listAdminLists(), getActiveLanguages()]);
  const base = `/admin/${AREA_SLUG[area]}/listas`;
  const q = (sp.q ?? "").trim().toLowerCase();
  const shown = q ? lists.filter((l) => l.name_pt.toLowerCase().includes(q) || l.key.includes(q)) : lists;
  const selectedKey = lists.some((l) => l.key === sp.l) ? sp.l! : shown[0]?.key;
  const detail = selectedKey ? await getAdminList(selectedKey) : null;
  const href = (key: string) => `${base}?${new URLSearchParams({ l: key, ...(q ? { q: sp.q! } : {}) })}`;

  return (
    <>
      <h1>{t("admin.lists.title")}</h1>
      <p className="sub">{t("admin.lists.sub")}</p>
      <div className="lists">
        <aside className="panel" aria-label={t("admin.lists.title")}>
          <form method="get" action={base} className="row" style={{ alignItems: "end", flexWrap: "nowrap" }}>
            <label className="f" style={{ margin: 0, flex: 1 }}>
              <span className="sr-only">{t("admin.lists.search")}</span>
              <input type="search" name="q" defaultValue={sp.q ?? ""} placeholder={t("admin.lists.search")} aria-label={t("admin.lists.search")} />
            </label>
            <button className="btn ghost" type="submit">{t("admin.lists.searchBtn")}</button>
          </form>
          {shown.length === 0 && <p className="meta">{t("admin.lists.none")}</p>}
          {LIST_AREAS.map((a) => {
            const group = shown.filter((l) => l.area === a);
            if (!group.length) return null;
            return (
              <nav key={a} aria-label={t(`admin.lists.area.${a}`)}>
                <h3>{t(`admin.lists.area.${a}`)}</h3>
                <ul className="lnav">
                  {group.map((l) => (
                    <li key={l.key}>
                      <Link href={href(l.key)} aria-current={l.key === selectedKey ? "page" : undefined} data-testid={`list-link-${l.key}`}>
                        <span>{l.name_pt}</span>
                        <span className="row" style={{ gap: 4 }}>
                          {l.open_suggestions > 0 && <span className="bd warn">{l.open_suggestions}</span>}
                          <span className="bd">{l.items}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            );
          })}
        </aside>

        <section>
          {!detail ? <EmptyState icon="folder" title={t("admin.lists.select")} /> : (
            <div className="panel" data-testid="list-detail" data-list={detail.list.key}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <h2 style={{ margin: 0 }}>{detail.list.name_pt}</h2>
                <span className={`bd ${KIND_TONE[detail.list.kind]}`} data-testid="list-kind">{t(`admin.lists.kind.${detail.list.kind}`)}</span>
              </div>
              <p>{detail.list.description_pt}</p>
              <p className="meta">
                <b>{t("admin.lists.usedIn")}:</b>{" "}
                {detail.list.used_by.length ? detail.list.used_by.map((u) => <code key={u} style={{ marginRight: 6 }}>{u}</code>) : t("admin.lists.usedNowhere")}
                <br />
                <b>{t("admin.lists.managedBy")}:</b> {t(`admin.lists.owner.${detail.list.owner_role}`)}
              </p>

              {detail.list.kind === "imported" ? (
                <>
                  <p className="note">{t("admin.lists.readOnly")}</p>
                  <div className="scroll">
                    <table data-testid="territory-table">
                      <thead>
                        <tr>
                          <th>{t("admin.lists.col.code")}</th>
                          <th>{t("admin.lists.col.name")}</th>
                          {detail.list.key === "municipalities" && <><th>{t("admin.lists.col.district")}</th><th>{t("admin.lists.col.island")}</th></>}
                          <th>{t("admin.lists.col.active")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.territory.map((r) => (
                          <tr key={r.code}>
                            <td>{r.code}</td>
                            <td>{r.name}</td>
                            {detail.list.key === "municipalities" && <><td>{r.district}</td><td>{r.island ?? ""}</td></>}
                            <td>{r.active ? "✓" : <span className="bd">{t("admin.lists.inactive")}</span>}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {detail.list.key === "municipalities" && me?.access.isSuperadmin && <ImportTerritory current={detail.territory} />}
                </>
              ) : (
                <ListEditor detail={detail} langs={langs} />
              )}

              {detail.list.allow_suggestions && (
                <>
                  <h2 style={{ marginTop: 18 }}>{t("admin.lists.sugg.title")}</h2>
                  <Suggestions suggestions={detail.suggestions} items={detail.items} />
                </>
              )}
            </div>
          )}
        </section>
      </div>

      <div className="note" style={{ marginTop: 18 }} data-testid="list-kinds-help">
        <b>{t("admin.lists.foot.title")}</b>
        <ul style={{ margin: "6px 0 0", paddingLeft: 20 }}>
          <li>{t("admin.lists.foot.editable")}</li>
          <li>{t("admin.lists.foot.rules")}</li>
          <li>{t("admin.lists.foot.imported")}</li>
        </ul>
      </div>
    </>
  );
}
