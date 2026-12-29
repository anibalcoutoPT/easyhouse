import { getLocale, getT } from "@/lib/i18n";
import { listOpenQuoteRequestsForMe, listProfessionalBookings } from "@/lib/services/data";
import { bookingTitle, bookingWhen, eur } from "@/lib/services/labels";
import { ProposalForm, TransitionButtons } from "../ProActions";
import { getCatalog } from "@/lib/catalog";

// /servicos/profissional/pedidos — V.serv_profissional_novos
export default async function Page() {
  const [t, locale, bookings, requests] = await Promise.all([
    getT(), getLocale(), listProfessionalBookings(["requested"]), listOpenQuoteRequestsForMe(),
  ]);
  const cat = await getCatalog();
  return (
    <>
      <h1>{t("tab.services.professional.pedidos")}</h1>
      <p className="sub">{t("services.newIntro")}</p>
      <h2>{t("services.bookings")}</h2>
      <div className="list">
        {bookings.map((b) => (
          <div className="item" key={b.id} data-testid="new-booking">
            <div className="tx">
              <b>{bookingTitle(t, cat, b)}</b> · {b.client_name}
              <div className="meta">{bookingWhen(t, locale, b)} · {b.description} · {eur(b.price_cents + b.callout_cents, locale)}</div>
            </div>
            <TransitionButtons id={b.id} to={[{ status: "confirmed", variant: "btn eco" }, { status: "cancelled", variant: "btn ghost" }]} />
          </div>
        ))}
        {!bookings.length && <p className="meta">{t("services.noNewBookings")}</p>}
      </div>
      <h2 style={{ marginTop: 18 }}>{t("services.quoteRequests")}</h2>
      <div className="list">
        {requests.map((r) => (
          <div className="panel" key={r.id}>
            <b>{r.title}</b>
            <p className="meta">{r.description}</p>
            <ProposalForm requestId={r.id} />
          </div>
        ))}
        {!requests.length && <p className="meta">{t("services.noQuoteRequests")}</p>}
      </div>
    </>
  );
}
