import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { formatEur } from "@easyhouse/shared";
import type { MessageKey } from "@easyhouse/i18n";
import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { useColors } from "@/lib/theme";
import { fdate } from "@/lib/data/build-labels";
import { changeOrders, decideChangeOrder, errKey, photoUrls, sharedDiary, type PartyWork } from "@/lib/data/site";
import { Badge, Button, Field, Loading, Note, Panel, Row, T, useToast } from "@/components/ui";
import { useCatalog } from "@/lib/catalog";

// Família, mediadora e fiscal (ecrãs 10 e 11): trabalhos a mais enviados e diário partilhado de uma obra.
// Só a família decide (a BD confirma). Nunca há custos internos: o RLS só devolve o que é partilhado.
const BADGE = { draft: undefined, sent: "warn", approved: "eco", refused: "bad" } as const;

export function PartyWorkPanels({ w, canDecide, onChanged }: { w: PartyWork; canDecide: boolean; onChanged?: () => void }) {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const c = useColors();
  const data = useLoad(async () => {
    const [items, diary] = await Promise.all([changeOrders(w.work_id), sharedDiary(w.work_id)]);
    const urls = await photoUrls([...items.map((i) => i.photo_path), ...diary.flatMap((d) => d.photos)]);
    return { items, diary, urls };
  }, [w.work_id]);
  if (data.loading || data.error) return <Loading error={data.error} onRetry={data.reload} />;
  const { items, diary, urls } = data.data!;

  return (
    <>
      <Panel title={t("site.extra.title")}>
        {!canDecide && w.stale_change_orders > 0 && <T tone="warn" weight="semibold">{t("site.extra.stale", { n: w.stale_change_orders })}</T>}
        {canDecide && items.some((c) => c.status === "sent") && <Note>{t("site.extra.familyLead")}</Note>}
        {items.length === 0 && <Note>{t("site.extra.none")}</Note>}
        {items.map((co) => (
          <View key={co.id} style={[s.item, { borderColor: c.line }]}>
            <Row style={{ justifyContent: "space-between" }}>
              <Badge kind={BADGE[co.status]} label={t(`site.extra.status.${co.status}` as MessageKey)} />
              <T weight="bold">{formatEur(co.amount_cents, locale)}</T>
            </Row>
            {co.photo_path && urls[co.photo_path] ? <Image source={{ uri: urls[co.photo_path] }} style={s.photo} /> : null}
            <T size={17} weight="semibold">{co.description}</T>
            <Note>{t("site.extra.days", { n: co.extra_days })} · {cat.label("quote_chapters", co.chapter_key)}</Note>
            {co.refusal_reason ? <T tone="bad">{co.refusal_reason}</T> : null}
            {canDecide && co.status === "sent" && <Decide id={co.id} onDone={() => { data.reload(); onChanged?.(); }} />}
          </View>
        ))}
      </Panel>
      <Panel title={t("site.diary.familyTitle")}>
        {diary.length === 0 && <Note>{t("site.diary.none")}</Note>}
        {diary.map((d) => (
          <View key={d.id} style={[s.item, { borderColor: c.line }]}>
            <T weight="bold">{fdate(d.day)}</T>
            {d.work_done ? <T>{d.work_done}</T> : null}
            {d.who_present ? <Note>{t("site.diary.who")}: {d.who_present}</Note> : null}
            {d.problems ? <Note>{t("site.diary.problems")}: {d.problems}</Note> : null}
            <Row>{d.photos.map((p) => urls[p] ? <Image key={p} source={{ uri: urls[p] }} style={s.thumb} /> : null)}</Row>
          </View>
        ))}
      </Panel>
    </>
  );
}

function Decide({ id, onDone }: { id: string; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [refusing, setRefusing] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const decide = async (d: "approved" | "refused") => {
    setBusy(true);
    setErr(null);
    try {
      await decideChangeOrder(id, d, d === "refused" ? reason : undefined);
      toast(t(d === "approved" ? "site.extra.approvedToast" : "site.extra.refusedToast"));
      onDone();
    } catch (e) {
      setErr(t(errKey(e) as MessageKey));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: 8 }}>
      {refusing && <Field label={t("site.extra.refuseReason")} value={reason} onChangeText={setReason} maxLength={500} />}
      <Row>
        {!refusing && <Button variant="eco" label={t("site.extra.approve")} onPress={() => decide("approved")} disabled={busy} />}
        <Button variant={refusing ? "primary" : "ghost"} label={t("site.extra.refuse")} onPress={() => (refusing ? decide("refused") : setRefusing(true))} disabled={busy} />
        {refusing && <Button variant="ghost" label={t("common.cancel")} onPress={() => setRefusing(false)} />}
      </Row>
      {err && <T tone="bad">{err}</T>}
    </View>
  );
}

const s = StyleSheet.create({
  item: { gap: 6, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth },
  photo: { width: "100%", aspectRatio: 4 / 3, borderRadius: 10 },
  thumb: { width: 96, height: 72, borderRadius: 8 },
});
