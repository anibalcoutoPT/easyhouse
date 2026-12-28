import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { listOpenQuoteRequestsForMe, listProfessionalBookings } from "@/lib/data/services";
import { bookingTitle, bookingWhen, eur } from "@/lib/data/services-labels";
import { ProposalForm, TransitionButtons } from "@/components/services/ProActions";
import { H1, H2, Item, List, Loading, Note, Panel, Screen, T } from "@/components/ui";
import { useCatalog } from "@/lib/catalog";

// /servicos/profissional/pedidos — V.serv_profissional_novos: marcações a aceitar e pedidos de orçamento
// → "O que inclui" → Enviar proposta.
export default function NewRequests() {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const { data, loading, error, reload, refresh, refreshing } = useLoad(async () => {
    const [bookings, requests] = await Promise.all([listProfessionalBookings(["requested"]), listOpenQuoteRequestsForMe()]);
    return { bookings, requests };
  });
  if (loading || error || !data) return <Loading error={error} onRetry={reload} />;

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <H1>{t("tab.services.professional.pedidos")}</H1>
      <T tone="mut">{t("services.newIntro")}</T>
      <H2>{t("services.bookings")}</H2>
      {data.bookings.length ? (
        <List>
          {data.bookings.map((b, i) => (
            <Item key={b.id} last={i === data.bookings.length - 1}>
              <T><T weight="bold">{bookingTitle(t, cat, b)}</T> · {b.client_name}</T>
              <Note>{bookingWhen(t, locale, b)} · {b.description} · {eur(b.price_cents + b.callout_cents, locale)}</Note>
              <TransitionButtons id={b.id} onDone={reload}
                to={[{ status: "confirmed", variant: "eco" }, { status: "cancelled", variant: "ghost" }]} />
            </Item>
          ))}
        </List>
      ) : <Note>{t("services.noNewBookings")}</Note>}

      <H2>{t("services.quoteRequests")}</H2>
      {data.requests.map((r) => (
        <Panel key={r.id}>
          <T weight="bold">{r.title}</T>
          <Note>{r.description}</Note>
          <ProposalForm requestId={r.id} onDone={reload} />
        </Panel>
      ))}
      {!data.requests.length && <Note>{t("services.noQuoteRequests")}</Note>}
    </Screen>
  );
}
