import { getLocale, getT } from "@/lib/i18n";
import { getServicesCatalog, listClientQuoteRequests, listProfessionalCards } from "@/lib/services/data";
import { eur } from "@/lib/services/labels";
import { Stars } from "@/components/services/bits";
import { ChooseButton, NewQuoteForm } from "./QuoteForms";
import { getCatalog } from "@/lib/catalog";

// /servicos/cliente/orcamentos — V.serv_cliente_orcamentos
export default async function Page() {
  const [t, locale, catalog, requests] = await Promise.all([getT(), getLocale(), getServicesCatalog(), listClientQuoteRequests()]);
  const cat = await getCatalog();
  const proIds = [...new Set(requests.flatMap((r) => r.proposals.map((p) => p.professional_id)))];
  const pros = new Map((proIds.length ? await listProfessionalCards({ ids: proIds }) : []).map((p) => [p.id, p]));
  const date = (iso: string) => new Date(iso).toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit", timeZone: "Europe/Lisbon" });

  return (
    <>
      <h1>{t("tab.services.client.orcamentos")}</h1>
      <p className="sub">{t("services.quotesIntro")}</p>
      <NewQuoteForm categories={catalog.categories} />
      <div className="list" style={{ marginTop: 16 }}>
        {requests.map((r) => (
          <div className="panel" key={r.id}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div>
                <h2 style={{ margin: 0 }}>{r.title}</h2>
                <div className="meta">
                  {t("services.quoteMeta", {
                    cat: cat.label("service_categories", r.category_key),
                    date: date(r.created_at),
                    sent: t(r.targets.length === 1 ? "services.count.one" : "services.count.other", { n: r.targets.length }),
                  })}
                </div>
              </div>
              <span className={r.status === "awarded" ? "bd eco" : "bd cg"}>
                {r.status === "awarded"
                  ? t("services.awarded")
                  : t(r.proposals.length === 1 ? "services.proposals.one" : "services.proposals.other", { n: r.proposals.length })}
              </span>
            </div>
            {r.proposals.length ? (
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{t("services.professional")}</th>
                      <th scope="col">{t("services.rating")}</th>
                      <th scope="col">{t("services.duration")}</th>
                      <th scope="col">{t("services.includes")}</th>
                      <th scope="col" className="n">{t("services.amount")}</th>
                      <th scope="col"><span className="sr-only">{t("services.choose")}</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...r.proposals].sort((a, b) => a.amount_cents - b.amount_cents).map((x) => {
                      const p = pros.get(x.professional_id);
                      return (
                        <tr key={x.id}>
                          <td>{p?.name ?? "—"}</td>
                          <td>{p ? <Stars rating={p.rating} locale={locale} t={t} /> : "—"}</td>
                          <td>{x.duration}</td>
                          <td>{x.includes}</td>
                          <td className="n"><b>{eur(x.amount_cents, locale)}</b></td>
                          <td>
                            {r.status === "open" ? <ChooseButton proposalId={x.id} /> : x.chosen ? <span className="bd eco">{t("services.chosen")}</span> : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="meta">{t("services.waitingProposals")}</p>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
