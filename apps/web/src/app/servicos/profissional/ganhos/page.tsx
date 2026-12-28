import { formatRating } from "@easyhouse/shared";
import { getLocale, getT } from "@/lib/i18n";
import { getFees, getMyProfessional, listProfessionalBookings } from "@/lib/services/data";
import { bookingTitle, eur } from "@/lib/services/labels";
import { createClient } from "@/lib/supabase/server";
import { getCatalog } from "@/lib/catalog";

// /servicos/profissional/ganhos — V.serv_profissional_ganhos
export default async function Page() {
  const [t, locale, fees, pro, paid] = await Promise.all([
    getT(), getLocale(), getFees(), getMyProfessional(), listProfessionalBookings(["paid", "reviewed"], "paid"),
  ]);
  const cat = await getCatalog();

  // Este mês (hora de Lisboa), só trabalhos pagos.
  const monthKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Europe/Lisbon" }).slice(0, 7);
  const thisMonth = monthKey(new Date().toISOString());
  const monthPaid = paid.filter((b) => b.paid_at && monthKey(b.paid_at) === thisMonth);
  const net = monthPaid.reduce((a, b) => a + (b.payout_cents ?? 0), 0);

  // Pedidos aceites: todos os que o profissional decidiu, menos os que recusou.
  let accepted = 100;
  if (pro) {
    const supabase = await createClient();
    const [all, refused] = await Promise.all([
      supabase.from("bookings").select("id", { count: "exact", head: true }).eq("professional_id", pro.id)
        .or("cancelled_by.is.null,cancelled_by.eq.professional").neq("status", "requested"),
      supabase.from("bookings").select("id", { count: "exact", head: true }).eq("professional_id", pro.id).eq("cancelled_by", "professional"),
    ]);
    if (all.count) accepted = Math.round((100 * (all.count - (refused.count ?? 0))) / all.count);
  }

  return (
    <>
      <h1>{t("tab.services.professional.ganhos")}</h1>
      <p className="sub">{t("services.earningsIntro", { pct: fees.servicesCommissionPct })}</p>
      <div className="stats">
        <div className="stat"><b data-testid="earnings-net">{eur(net, locale)}</b><span>{t("services.earnings.month")}</span></div>
        <div className="stat"><b data-testid="earnings-jobs">{monthPaid.length}</b><span>{t("services.earnings.jobs")}</span></div>
        <div className="stat"><b>{pro?.rating ? formatRating(pro.rating, locale) : "–"}</b><span>{t("services.rating")}</span></div>
        <div className="stat"><b>{accepted}%</b><span>{t("services.earnings.accepted")}</span></div>
      </div>
      <div className="panel">
        <h2>{t("services.earnings.recent")}</h2>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">{t("services.service")}</th>
                <th scope="col">{t("services.client")}</th>
                <th scope="col" className="n">{t("services.gross")}</th>
                <th scope="col" className="n">{t("services.net")}</th>
              </tr>
            </thead>
            <tbody>
              {paid.slice(0, 10).map((b) => (
                <tr key={b.id} data-testid="payment-row">
                  <td>{bookingTitle(t, cat, b)}</td>
                  <td>{b.client_name}</td>
                  <td className="n">{eur(b.price_cents + b.callout_cents, locale)}</td>
                  <td className="n">{eur(b.payout_cents ?? 0, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
