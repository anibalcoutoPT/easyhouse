import { View } from "react-native";
import { formatRating } from "@easyhouse/shared";
import { supabase } from "@/lib/supabase";
import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { getFees, getMyProfessional, listProfessionalBookings } from "@/lib/data/services";
import { bookingTitle, eur } from "@/lib/data/services-labels";
import { H1, Item, List, Loading, Note, Panel, Row, Screen, Stats, T } from "@/components/ui";
import { useCatalog } from "@/lib/catalog";

// /servicos/profissional/ganhos — V.serv_profissional_ganhos: trabalhos do mês, pedidos aceites,
// pagamentos recentes (líquido após a comissão). As mesmas contas da web.
export default function Earnings() {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const { data, loading, error, reload, refresh, refreshing } = useLoad(async () => {
    const [fees, pro, paid] = await Promise.all([getFees(), getMyProfessional(), listProfessionalBookings(["paid", "reviewed"], "paid")]);
    // Pedidos aceites: todos os que o profissional decidiu, menos os que recusou.
    let accepted = 100;
    if (pro) {
      const [all, refused] = await Promise.all([
        supabase.from("bookings").select("id", { count: "exact", head: true }).eq("professional_id", pro.id)
          .or("cancelled_by.is.null,cancelled_by.eq.professional").neq("status", "requested"),
        supabase.from("bookings").select("id", { count: "exact", head: true }).eq("professional_id", pro.id).eq("cancelled_by", "professional"),
      ]);
      if (all.count) accepted = Math.round((100 * (all.count - (refused.count ?? 0))) / all.count);
    }
    return { fees, pro, paid, accepted };
  });
  if (loading || error || !data) return <Loading error={error} onRetry={reload} />;

  // Este mês (hora de Lisboa), só trabalhos pagos.
  const monthKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Europe/Lisbon" }).slice(0, 7);
  const thisMonth = monthKey(new Date().toISOString());
  const monthPaid = data.paid.filter((b) => b.paid_at && monthKey(b.paid_at) === thisMonth);
  const net = monthPaid.reduce((a, b) => a + (b.payout_cents ?? 0), 0);
  const recent = data.paid.slice(0, 10);

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <H1>{t("tab.services.professional.ganhos")}</H1>
      <T tone="mut">{t("services.earningsIntro", { pct: data.fees.servicesCommissionPct })}</T>
      <Stats items={[
        { value: eur(net, locale), label: t("services.earnings.month") },
        { value: String(monthPaid.length), label: t("services.earnings.jobs") },
        { value: data.pro?.rating ? formatRating(data.pro.rating, locale) : "–", label: t("services.rating") },
        { value: `${data.accepted}%`, label: t("services.earnings.accepted") },
      ]} />
      <Panel title={t("services.earnings.recent")}>
        {recent.length ? (
          <List>
            {recent.map((b, i) => (
              <Item key={b.id} last={i === recent.length - 1}>
                <Row style={{ justifyContent: "space-between", flexWrap: "nowrap" }}>
                  <View style={{ flex: 1 }}>
                    <T weight="semibold">{bookingTitle(t, cat, b)}</T>
                    <Note>{t("services.client")}: {b.client_name}</Note>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <T weight="bold">{eur(b.payout_cents ?? 0, locale)}</T>
                    <Note>{t("services.gross")}: {eur(b.price_cents + b.callout_cents, locale)}</Note>
                  </View>
                </Row>
              </Item>
            ))}
          </List>
        ) : <Note>—</Note>}
      </Panel>
    </Screen>
  );
}
