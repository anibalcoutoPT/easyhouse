import { View } from "react-native";
import { useI18n } from "@/lib/i18n";
import { useMe } from "@/lib/session";
import { useLoad } from "@/lib/live";
import { listProfessionalBookings } from "@/lib/data/services";
import { bookingTitle, bookingWhen, eur } from "@/lib/data/services-labels";
import { StatusBadge } from "@/components/services/bits";
import { TransitionButtons } from "@/components/services/ProActions";
import { Empty, H1, H2, Loading, Note, Panel, Row, Screen, T } from "@/components/ui";
import { useCatalog } from "@/lib/catalog";

// /servicos/profissional/agenda — V.serv_profissional_agenda: marcações do dia → Estou a caminho → Trabalho concluído.
export default function Agenda() {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const me = useMe();
  const { data, loading, error, reload, refresh, refreshing } = useLoad(() => listProfessionalBookings(["confirmed", "on_the_way", "done"]));
  if (loading || error || !data) return <Loading error={error} onRetry={reload} />;

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <H1>{t("services.agendaOf", { name: me.name.split(" ")[0] ?? "" })}</H1>
      <T tone="mut">{t(data.length === 1 ? "services.agendaIntro.one" : "services.agendaIntro.other", { n: data.length })}</T>
      {data.map((b) => (
        <Panel key={b.id}>
          <Row style={{ justifyContent: "space-between", alignItems: "flex-start", flexWrap: "nowrap" }}>
            <View style={{ flex: 1 }}>
              <H2 style={{ marginBottom: 0 }}>{bookingTitle(t, cat, b)}</H2>
              <Note>{b.client_name} · {bookingWhen(t, locale, b)} · {eur(b.price_cents + b.callout_cents, locale)}</Note>
            </View>
            <StatusBadge status={b.status} />
          </Row>
          {b.description ? <Note>{b.description}</Note> : null}
          {b.status === "confirmed" && <TransitionButtons id={b.id} to={[{ status: "on_the_way", variant: "primary" }]} onDone={reload} />}
          {b.status === "on_the_way" && <TransitionButtons id={b.id} to={[{ status: "done", variant: "eco" }]} onDone={reload} />}
          {b.status === "done" && <Note>{t("services.waitingClient")}</Note>}
        </Panel>
      ))}
      {!data.length && <Empty icon="cal" title={t("services.agendaFree")} />}
    </Screen>
  );
}
