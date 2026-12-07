import { getT } from "@/lib/i18n";
import { listComplaints } from "@/lib/admin/data";
import { ComplaintActions } from "./ComplaintActions";

// V.serv_admin_reclamacoes: abertas com Ativar garantia | Reembolsar; resolvidas com a decisão.
export default async function Page() {
  const t = await getT();
  const complaints = await listComplaints();
  return (
    <>
      <h1>{t("admin.compl.title")}</h1>
      <p className="sub">{t("admin.compl.sub")}</p>
      <div className="list">
        {complaints.length ? complaints.map((c) => (
          <div className="item" key={c.id} data-testid="complaint" data-ref={c.ref}>
            <div className="tx">
              <b>{c.ref} · {t(`admin.compl.type.${c.type}`)}</b> · {c.client}{c.professional ? ` ${t("admin.compl.about", { pro: c.professional })}` : ""}
              <div>{c.body}</div>
            </div>
            {c.status === "open"
              ? <ComplaintActions id={c.id} />
              : <span className="bd eco">{t(`admin.compl.resolution.${c.resolution ?? "guarantee"}`)}</span>}
          </div>
        )) : <div className="item"><span className="meta">{t("admin.compl.empty")}</span></div>}
      </div>
    </>
  );
}
