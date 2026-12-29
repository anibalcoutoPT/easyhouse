import { getT } from "@/lib/i18n";
import { listPendingProfessionals } from "@/lib/admin/data";
import { VerifyProfessional } from "./VerifyProfessional";
import { getCatalog } from "@/lib/catalog";

// V.serv_admin_profs: profissionais com a conta aprovada mas ainda não visíveis na pesquisa.
export default async function Page() {
  const t = await getT();
  const cat = await getCatalog();
  const pros = await listPendingProfessionals();
  return (
    <>
      <h1>{t("admin.verify.title")}</h1>
      <p className="sub">{t("admin.verify.sub")}</p>
      <div style={{ display: "grid", gap: 16 }}>
        {pros.length ? pros.map((p) => (
          <div className="panel" key={p.id} data-testid="pending-professional">
            <h2>{p.name}</h2>
            <p className="meta">{cat.label("service_categories", p.category_key)} · {p.municipality}</p>
            <VerifyProfessional id={p.id} name={p.name} />
          </div>
        )) : <p className="meta">{t("admin.verify.empty")}</p>}
      </div>
    </>
  );
}
