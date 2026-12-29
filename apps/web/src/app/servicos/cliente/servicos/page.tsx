import { getLocale, getT } from "@/lib/i18n";
import { listClientBookings, reviewedBookingIds } from "@/lib/services/data";
import { bookingTitle, bookingWhen, eur } from "@/lib/services/labels";
import { BookingTrack, StatusBadge } from "@/components/services/bits";
import { ClientBookingActions } from "./ClientBookingActions";
import { getCatalog } from "@/lib/catalog";

// /servicos/cliente/servicos — V.serv_cliente_marcacoes
export default async function Page() {
  const [t, locale, bookings] = await Promise.all([getT(), getLocale(), listClientBookings()]);
  const cat = await getCatalog();
  const reviewed = await reviewedBookingIds(bookings.map((b) => b.id));

  return (
    <>
      <h1>{t("tab.services.client.servicos")}</h1>
      <p className="sub">{t("services.myIntro")}</p>
      <div className="list">
        {bookings.map((b) => (
          <div className="panel" key={b.id} data-testid="booking">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div>
                <h2 style={{ margin: 0 }}>{bookingTitle(t, cat, b)}</h2>
                <div className="meta">
                  {b.professional?.name} · {bookingWhen(t, locale, b)} · {eur(b.price_cents + b.callout_cents + b.service_fee_cents, locale)}
                </div>
              </div>
              <StatusBadge status={b.status} t={t} />
            </div>
            {b.status !== "cancelled" && <BookingTrack status={b.status} t={t} />}
            <p className="meta">{b.description}</p>
            <ClientBookingActions id={b.id} status={b.status} guaranteeUntil={b.guarantee_until} reviewed={reviewed.has(b.id) || b.status === "reviewed"} />
          </div>
        ))}
        {!bookings.length && <p className="meta">{t("services.noBookings")}</p>}
      </div>
    </>
  );
}
