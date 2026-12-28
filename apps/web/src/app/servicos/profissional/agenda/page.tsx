import { getAccess } from "@/lib/access";
import { getLocale, getT } from "@/lib/i18n";
import { listProfessionalBookings } from "@/lib/services/data";
import { bookingTitle, bookingWhen, eur } from "@/lib/services/labels";
import { StatusBadge } from "@/components/services/bits";
import { TransitionButtons } from "../ProActions";
import { getCatalog } from "@/lib/catalog";

// /servicos/profissional/agenda — V.serv_profissional_agenda
export default async function Page() {
  const [t, locale, me, bookings] = await Promise.all([
    getT(), getLocale(), getAccess(), listProfessionalBookings(["confirmed", "on_the_way", "done"]),
  ]);
  const cat = await getCatalog();
  return (
    <>
      <h1>{t("services.agendaOf", { name: me?.name.split(" ")[0] ?? "" })}</h1>
      <p className="sub">{t(bookings.length === 1 ? "services.agendaIntro.one" : "services.agendaIntro.other", { n: bookings.length })}</p>
      <div className="list">
        {bookings.map((b) => (
          <div className="panel" key={b.id} data-testid="agenda-booking">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div>
                <h2 style={{ margin: 0 }}>{bookingTitle(t, cat, b)}</h2>
                <div className="meta">{b.client_name} · {bookingWhen(t, locale, b)} · {eur(b.price_cents + b.callout_cents, locale)}</div>
              </div>
              <StatusBadge status={b.status} t={t} />
            </div>
            <p className="meta" style={{ marginTop: 8 }}>{b.description}</p>
            {b.status === "confirmed" && <TransitionButtons id={b.id} to={[{ status: "on_the_way", variant: "btn" }]} />}
            {b.status === "on_the_way" && <TransitionButtons id={b.id} to={[{ status: "done", variant: "btn eco" }]} />}
            {b.status === "done" && <span className="meta">{t("services.waitingClient")}</span>}
          </div>
        ))}
        {!bookings.length && <p className="meta">{t("services.agendaFree")}</p>}
      </div>
    </>
  );
}
