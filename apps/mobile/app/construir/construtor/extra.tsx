import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { formatEur, parseEurToCents } from "@easyhouse/shared";
import type { MessageKey } from "@easyhouse/i18n";
import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { takePhoto, uploadFile, uniqueName, type PickedFile } from "@/lib/upload";
import { changeOrders, createAndSendChangeOrder, errKey, myWorks, photoUrls } from "@/lib/data/site";
import { Sheet } from "@/components/Sheet";
import { Select } from "@/components/Select";
import { BigButton } from "@/components/site/BigButton";
import { Badge, Button, Card, Empty, Field, H1, Loading, Note, Row, Screen, T, useToast } from "@/components/ui";
import { useCatalog } from "@/lib/catalog";

// /construir/construtor/extra?obra= — "Trabalho a mais" (ecrã 4): foto + descrição + valor + dias a mais → enviar à
// família. A família aprova ou recusa; ao aprovar, a BD atualiza o contrato, o prazo e o plano de custos.

const STATUS_BADGE = { draft: undefined, sent: "warn", approved: "eco", refused: "bad" } as const;

export default function ExtraWorks() {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const { obra } = useLocalSearchParams<{ obra?: string }>();
  const works = useLoad(myWorks, []);
  const work = works.data?.find((w) => w.work_id === obra) ?? works.data?.find((w) => w.active && w.kind === "easyhouse");
  const list = useLoad(async () => {
    if (!work) return null;
    const items = await changeOrders(work.work_id);
    return { items, urls: await photoUrls(items.map((i) => i.photo_path)) };
  }, [work?.work_id]);
  const [open, setOpen] = useState(false);

  if (works.loading || list.loading) return <Loading />;
  if (works.error || list.error) return <Loading error={works.error ?? list.error} onRetry={() => { works.reload(); list.reload(); }} />;
  if (!work || work.kind !== "easyhouse") return <Screen><Empty icon="doc" title={t("site.extra.onlyEasyhouse")} /></Screen>;

  return (
    <Screen onRefresh={list.refresh} refreshing={list.refreshing}>
      <View>
        <Note>{work.title}</Note>
        <H1>{t("site.extra.title")}</H1>
        <T tone="mut">{t("site.extra.lead")}</T>
      </View>
      <BigButton testID="new-extra" label={t("site.extra.new")} icon="plus" tone="primary" onPress={() => setOpen(true)} disabled={!work.writable} />
      {list.data?.items.length === 0 && <Empty icon="doc" title={t("site.extra.none")} />}
      {list.data?.items.map((c) => (
        <Card key={c.id}>
          <Row style={{ justifyContent: "space-between" }}>
            <Badge kind={STATUS_BADGE[c.status]} label={t(`site.extra.status.${c.status}` as MessageKey)} />
            <T weight="bold">{formatEur(c.amount_cents, locale)}</T>
          </Row>
          {c.photo_path && list.data?.urls[c.photo_path] ? <Image source={{ uri: list.data.urls[c.photo_path] }} style={s.photo} /> : null}
          <T size={17} weight="semibold">{c.description}</T>
          <Note>{t("site.extra.days", { n: c.extra_days })} · {cat.label("quote_chapters", c.chapter_key)}</Note>
          {c.refusal_reason ? <T tone="bad">{c.refusal_reason}</T> : null}
        </Card>
      ))}
      {open && <NewExtra workId={work.work_id} onClose={() => setOpen(false)} onSent={list.reload} />}
    </Screen>
  );
}

function NewExtra({ workId, onClose, onSent }: { workId: string; onClose: () => void; onSent: () => void }) {
  const { t } = useI18n();
  const cat = useCatalog();
  const toast = useToast();
  const [photo, setPhoto] = useState<PickedFile | null>(null);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [days, setDays] = useState("0");
  const [chapter, setChapter] = useState<string>("finishes");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const shoot = async () => {
    const r = await takePhoto();
    if (r.ok) setPhoto(r.file);
    else if (r.reason === "permission") setErr(t("crew.err.camera"));
  };

  const send = async () => {
    const cents = parseEurToCents(amount);
    const nDays = Number.parseInt(days || "0", 10);
    if (!description.trim()) return setErr(t("site.extra.needDescription"));
    if (!cents) return setErr(t("site.err.value"));
    if (!Number.isFinite(nDays) || nDays < 0 || nDays > 365) return setErr(t("site.err.invalid"));
    setBusy(true);
    try {
      let photoPath: string | null = null;
      if (photo) {
        photoPath = `${workId}/${uniqueName("jpg")}`;
        const up = await uploadFile("fotos-obra", photoPath, photo);
        if (up) photoPath = null;
      }
      await createAndSendChangeOrder({ workId, description, amountCents: cents, extraDays: nDays, chapterKey: chapter, photoPath });
      toast(t("site.extra.sent"));
      onSent();
      onClose();
    } catch (e) {
      setErr(t(errKey(e) as MessageKey));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onClose={onClose} title={t("site.extra.new")}>
      {photo ? <Image source={{ uri: photo.uri }} style={s.photo} /> : <Button variant="ghost" icon="camera" label={t("crew.takePhoto")} onPress={shoot} />}
      <Field label={t("site.extra.description")} value={description} onChangeText={setDescription} maxLength={500} multiline placeholder={t("site.extra.descriptionHint")} />
      <Row style={{ flexWrap: "nowrap" }}>
        <View style={{ flex: 1 }}><Field label={t("site.extra.amount")} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0,00" /></View>
        <View style={{ flex: 1 }}><Field label={t("site.extra.extraDays")} value={days} onChangeText={(v) => setDays(v.replace(/\D/g, "").slice(0, 3))} keyboardType="number-pad" /></View>
      </Row>
      <Select label={t("site.expense.chapter")} value={chapter} onChange={setChapter}
        options={cat.keys("quote_chapters").map((k) => ({ value: k, label: cat.label("quote_chapters", k) }))} />
      {err && <T tone="bad" weight="semibold">{err}</T>}
      <BigButton label={t("site.extra.send")} icon="send" tone="primary" onPress={send} disabled={busy} />
    </Sheet>
  );
}

const s = StyleSheet.create({
  photo: { width: "100%", aspectRatio: 4 / 3, borderRadius: 10 },
});
