import { useState } from "react";
import { View } from "react-native";
import { clientActions, defaultScores, type BookingStatus, type ReviewScores } from "@easyhouse/shared";
import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { listClientBookings, reviewedBookingIds, type Booking } from "@/lib/data/services";
import { bookingTitle, bookingWhen, eur } from "@/lib/data/services-labels";
import { releasePayment, reportProblem, submitReview, transitionBooking, type ActionResult } from "@/lib/actions/services";
import { Sheet } from "@/components/Sheet";
import { BookingTrack, StatusBadge } from "@/components/services/bits";
import { Badge, Button, Chip, Empty, Field, H1, H2, Loading, Note, Panel, Row, Screen, T, useToast } from "@/components/ui";
import { useCatalog } from "@/lib/catalog";

// /servicos/cliente/servicos — V.serv_cliente_marcacoes: marcações com estado; Cancelar sem custo;
// Confirmar e libertar pagamento (simulado); Algo correu mal / Usar a garantia (30 dias); Avaliar.
export default function MyServices() {
  const { t } = useI18n();
  const { data, loading, error, reload, refresh, refreshing } = useLoad(async () => {
    const bookings = await listClientBookings();
    const reviewed = await reviewedBookingIds(bookings.map((b) => b.id));
    return { bookings, reviewed };
  });

  if (loading || error || !data) return <Loading error={error} onRetry={reload} />;
  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <H1>{t("tab.services.client.servicos")}</H1>
      <T tone="mut">{t("services.myIntro")}</T>
      {data.bookings.map((b) => (
        <BookingPanel key={b.id} b={b} reviewed={data.reviewed.has(b.id) || b.status === "reviewed"} onChanged={reload} />
      ))}
      {!data.bookings.length && <Empty icon="cal" title={t("services.noBookings")} />}
    </Screen>
  );
}

const CRITERIA_LIST = "service_review_criteria"; // lista "Critérios de avaliação" (Serviços)

function BookingPanel({ b, reviewed, onChanged }: { b: Booking; reviewed: boolean; onChanged: () => void }) {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<null | "review" | "contact" | "guarantee">(null);
  const [err, setErr] = useState("");
  const [stars, setStars] = useState<ReviewScores>({});
  const [text, setText] = useState("");
  const a = clientActions(b.status as BookingStatus, b.guarantee_until);

  const run = async (fn: () => Promise<ActionResult>, okMsg: string) => {
    setErr("");
    setBusy(true);
    const res = await fn();
    setBusy(false);
    if (!res.ok) return setErr(t(res.error));
    setDialog(null);
    setText("");
    toast(okMsg);
    onChanged();
  };

  return (
    <Panel>
      <Row style={{ justifyContent: "space-between", alignItems: "flex-start", flexWrap: "nowrap" }}>
        <View style={{ flex: 1 }}>
          <H2 style={{ marginBottom: 0 }}>{bookingTitle(t, cat, b)}</H2>
          <Note>{b.professional?.name} · {bookingWhen(t, locale, b)} · {eur(b.price_cents + b.callout_cents + b.service_fee_cents, locale)}</Note>
        </View>
        <StatusBadge status={b.status} />
      </Row>
      {b.status !== "cancelled" && <BookingTrack status={b.status} />}
      {b.description ? <Note>{b.description}</Note> : null}
      <Row>
        {a.cancel && <Button small variant="ghost" busy={busy} label={t("services.cancelFree")} onPress={() => run(() => transitionBooking(b.id, "cancelled"), t("services.toast.cancelled"))} />}
        {a.release && <Button small variant="eco" busy={busy} label={t("services.release")} onPress={() => run(() => releasePayment(b.id), t("services.toast.released"))} />}
        {a.somethingWrong && <Button small variant="ghost" label={t("services.somethingWrong")} onPress={() => setDialog("contact")} />}
        {a.review && !reviewed && <Button small label={t("services.review")} onPress={() => setDialog("review")} />}
        {a.guarantee && <Button small variant="ghost" label={t("services.useGuarantee")} onPress={() => setDialog("guarantee")} />}
        {reviewed && <Badge kind="eco" label={t("services.reviewed")} />}
      </Row>
      {a.release && <Note tone="warn">{t("mobile.pay.simulated")}</Note>}
      {b.status === "disputed" && <Note>{t("services.disputedNote")}</Note>}
      {!dialog && err ? <T tone="bad">{err}</T> : null}

      <Sheet open={dialog === "review"} onClose={() => setDialog(null)} title={t("services.howWasIt")}>
        {cat.keys(CRITERIA_LIST).map((k) => (
          <View key={k} style={{ gap: 4 }}>
            <T weight="semibold" size={14}>{cat.label("service_review_criteria", k)}</T>
            <Row gap={4}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Chip key={n} label={"★".repeat(n)} selected={(stars[k] ?? 5) === n} onPress={() => setStars({ ...stars, [k]: n })} />
              ))}
            </Row>
          </View>
        ))}
        <Field label={t("services.comment")} value={text} onChangeText={setText} placeholder={t("services.commentPh")} multiline />
        {err ? <T tone="bad">{err}</T> : null}
        <Button busy={busy} label={t("services.publishReview")} onPress={() => run(() => submitReview({ bookingId: b.id, scores: { ...defaultScores(cat, CRITERIA_LIST), ...stars }, body: text }), t("services.toast.reviewed"))} />
      </Sheet>

      <Sheet open={dialog === "contact" || dialog === "guarantee"} onClose={() => setDialog(null)} title={t("services.problemTitle")}>
        <T tone="mut">{t("services.problemSub")}</T>
        <Field label={t("services.whatHappened")} value={text} onChangeText={setText} placeholder={t("services.whatHappenedPh")} multiline />
        {err ? <T tone="bad">{err}</T> : null}
        <Button busy={busy} label={t("services.send")}
          onPress={() => dialog && dialog !== "review" && run(() => reportProblem(b.id, dialog, text), t("services.toast.complaint"))} />
      </Sheet>
    </Panel>
  );
}
