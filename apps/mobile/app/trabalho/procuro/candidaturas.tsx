import { useState } from "react";
import { useRouter, type Href } from "expo-router";
import { responseState, tradesTitle, type OfferDetail } from "@easyhouse/shared";
import { useI18n } from "@/lib/i18n";
import { useCatalog } from "@/lib/catalog";
import { useLoad } from "@/lib/live";
import { myPhone, myResponses } from "@/lib/data/work";
import { answerContact, confirmHired, withdraw } from "@/lib/actions/work";
import { Badge, Button, Card, Empty, Field, H1, Loading, Note, Row, Screen, T, useToast } from "@/components/ui";

// /trabalho/procuro/candidaturas — estados: Enviado; A empresa quer falar consigo (partilhar o telemóvel Sim/Não);
// Contactado; Contratado → "Confirma que começou a trabalhar?"; Não avançou.
export default function Applications() {
  const { t } = useI18n();
  const { data, loading, error, reload, refresh, refreshing } = useLoad(async () => {
    const [list, phone] = await Promise.all([myResponses(), myPhone()]);
    return { list, phone };
  });
  if (loading || error || !data) return <Loading error={error} onRetry={reload} />;
  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <H1>{t("tab.work.worker.candidaturas")}</H1>
      <T tone="mut">{t("work.app.sub")}</T>
      {data.list.length === 0
        ? <Empty icon="inbox" title={t("work.app.none")} />
        : data.list.map((o) => <Application key={o.my_response_id} o={o} phone={data.phone} onDone={reload} />)}
    </Screen>
  );
}

function Application({ o, phone: savedPhone, onDone }: { o: OfferDetail; phone: string; onDone: () => void }) {
  const { t } = useI18n();
  const cat = useCatalog();
  const router = useRouter();
  const toast = useToast();
  const [phone, setPhone] = useState(savedPhone);
  const [busy, setBusy] = useState(false);
  const state = responseState(o.my_response_status!, Boolean(o.my_hired_confirmed_at));
  const id = o.my_response_id!;

  const run = async (fn: () => Promise<{ ok: boolean; error?: `${string}.${string}` }>, msg: `${string}.${string}`) => {
    setBusy(true);
    const r = await fn();
    setBusy(false);
    if (!r.ok) return toast(t(r.error!));
    toast(t(msg, { company: o.business_name }));
    onDone();
  };

  return (
    <Card onPress={() => router.push(`/trabalho/procuro/ofertas/${o.id}` as Href)}>
      <T weight="bold" size={17}>{tradesTitle(cat, t, o)}</T>
      <T tone="mut" size={14}>{o.business_name} · {o.concelho_name}</T>
      <Row style={{ flexWrap: "wrap", marginTop: 6 }} gap={6}>
        <Badge kind={state === "hired" ? "eco" : state === "notAdvanced" ? "bad" : state === "sent" ? undefined : "warn"} label={t(`work.app.state.${state}`)} />
        {o.my_origin === "invite" ? <Badge kind="cg" label={t("work.app.invited")} /> : null}
      </Row>
      {state === "contactRequested" && (
        <>
          <T weight="bold" style={{ marginTop: 8 }}>{t("work.app.sharePrompt", { company: o.business_name })}</T>
          <Field label={t("work.app.phone")} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
          <Row>
            <Button label={t("work.yes")} busy={busy} disabled={phone.trim().length < 9} onPress={() => run(() => answerContact(id, true, phone), "work.app.shared")} />
            <Button variant="ghost" label={t("work.no")} disabled={busy} onPress={() => run(() => answerContact(id, false, ""), "work.app.withdrawn")} />
          </Row>
        </>
      )}
      {state === "confirmHire" && (
        <>
          <T weight="bold" style={{ marginTop: 8 }}>{t("work.app.confirmQuestion")}</T>
          <Button label={t("work.app.confirmYes")} busy={busy} onPress={() => run(() => confirmHired(id), "work.app.confirmed")} style={{ alignSelf: "flex-start" }} />
        </>
      )}
      {(state === "sent" || state === "contacted") && (
        <Button variant="ghost" small label={t("work.app.withdraw")} disabled={busy} onPress={() => run(() => withdraw(id), "work.app.withdrawn")} style={{ alignSelf: "flex-start", marginTop: 6 }} />
      )}
      {state === "contacted" ? <Note>{t("work.app.shared", { company: o.business_name })}</Note> : null}
    </Card>
  );
}
