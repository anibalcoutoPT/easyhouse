import { useMemo, useState } from "react";
import { Image, StyleSheet, TextInput, View } from "react-native";
import type { EntryKind } from "@easyhouse/shared";
import type { MessageKey } from "@easyhouse/i18n";
import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { useMe } from "@/lib/session";
import { FONT, useColors } from "@/lib/theme";
import { takePhoto } from "@/lib/upload";
import { crewToday, myEntriesToday, myTimeToday, type CrewWork } from "@/lib/data/site";
import { enqueue, keepPhoto, newRef, useOutbox, type OutboxItem } from "@/lib/outbox";
import { Sheet } from "@/components/Sheet";
import { Icon, type AppIconName } from "@/components/Icon";
import { BigButton } from "@/components/site/BigButton";
import { Button, Card, Chip, Empty, H1, Loading, Note, Row, Screen, T, useToast } from "@/components/ui";

// Equipa de obra — UM ecrã (pedido "Gestão da obra", ecrã 1): a obra de hoje, a tarefa do dia e 4 botões grandes:
// Cheguei/Saí, Foto da obra, Falta material, Há um problema. Lista do que enviou hoje e do que está "por enviar".
// Cada registo: 1 toque + foto ou poucas palavras (o ditado do teclado serve para falar em vez de escrever).
// Sem rede: fica na fila do telemóvel e envia quando houver ligação. Nunca mostra valores nem dados da família.

const KIND_ICON: Record<EntryKind, AppIconName> = { photo: "camera", missing_material: "box", problem: "alert" };
const KIND_LABEL: Record<EntryKind, MessageKey> = {
  photo: "crew.kind.photo", missing_material: "crew.kind.missing_material", problem: "crew.kind.problem",
};

function hhmm(iso: string, locale: string) {
  return new Date(iso).toLocaleTimeString(locale === "en" ? "en-GB" : "pt-PT", { hour: "2-digit", minute: "2-digit" });
}

export default function CrewToday() {
  const { t, locale } = useI18n();
  const c = useColors();
  const me = useMe();
  const toast = useToast();
  const { items: outbox, online, retry } = useOutbox();
  const works = useLoad(crewToday, []);
  const [workId, setWorkId] = useState<string | null>(null);
  const work: CrewWork | undefined = works.data?.find((w) => w.work_id === workId) ?? works.data?.[0];

  const sent = useLoad(async () => {
    if (!work) return { entries: [], times: [] };
    const [entries, times] = await Promise.all([myEntriesToday(work.work_id), myTimeToday(work.work_id)]);
    return { entries, times };
  }, [work?.work_id, outbox.length]);

  const [composer, setComposer] = useState<EntryKind | null>(null);
  const [firstPhoto, setFirstPhoto] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState(false);

  // "Foto da obra": 1 toque abre logo a câmara; depois, texto opcional e Enviar.
  const openPhoto = async () => {
    const r = await takePhoto();
    if (r.ok) {
      setFirstPhoto(r.file.uri);
      setComposer("photo");
    } else if (r.reason === "permission") setCameraError(true);
  };
  const openText = (kind: EntryKind) => {
    setFirstPhoto(null);
    setComposer(kind);
  };

  const mine = useMemo(
    () => outbox.filter((i) => i.uid === me.userId && (!work || i.workId === work.work_id)),
    [outbox, me.userId, work],
  );

  // Está na obra? A última marcação ainda por enviar manda; senão, o que o servidor diz.
  const lastClock = [...mine].reverse().find((i): i is Extract<OutboxItem, { type: "clock" }> => i.type === "clock");
  const openTime = sent.data?.times.find((x) => !x.ended_at);
  const checkedIn = lastClock ? lastClock.kind === "in" : Boolean(openTime ?? work?.checked_in_at);

  if (works.loading) return <Loading />;
  if (works.error) return <Loading error={works.error} onRetry={works.reload} />;
  if (!work) {
    return (
      <Screen onRefresh={works.refresh} refreshing={works.refreshing}>
        <Empty icon="build" title={t("crew.noWork.title")} body={t("crew.noWork.body")} />
      </Screen>
    );
  }

  const clock = async () => {
    if (!me.userId) return;
    const kind = checkedIn ? "out" : "in";
    await enqueue({ ref: newRef(), uid: me.userId, type: "clock", workId: work.work_id, kind, at: new Date().toISOString() });
    toast(t(kind === "in" ? "crew.toast.in" : "crew.toast.out") + (online ? "" : ` · ${t("crew.pending.short")}`));
  };

  return (
    <Screen onRefresh={() => { works.refresh(); sent.refresh(); retry(); }} refreshing={works.refreshing}>
      {!online && (
        <View style={[s.banner, { backgroundColor: c.warnb, borderColor: c.warn }]} accessibilityRole="alert">
          <T weight="bold" tone="warn">{t("crew.offline")}</T>
        </View>
      )}

      <View>
        <Note>{t("crew.hello", { name: work.member_name.split(" ")[0] ?? "" })} · {work.builder_name}</Note>
        <H1>{work.title}</H1>
        {work.municipality ? <T tone="mut">{work.municipality}</T> : null}
      </View>

      {(works.data?.length ?? 0) > 1 && (
        <Row>
          {works.data!.map((w) => (
            <Chip key={w.work_id} label={w.title} selected={w.work_id === work.work_id} onPress={() => setWorkId(w.work_id)} />
          ))}
        </Row>
      )}

      <Card tint>
        <T size={14} weight="semibold" tone="mut">{t("crew.task")}</T>
        <T size={19} weight="bold">{work.today_task ?? t("crew.taskNone")}</T>
      </Card>

      <View style={s.grid}>
        <BigButton testID="crew-clock" label={t(checkedIn ? "crew.btn.out" : "crew.btn.in")} icon={checkedIn ? "out" : "clock"}
          tone={checkedIn ? "default" : "primary"} onPress={clock} />
        <BigButton testID="crew-photo" label={t("crew.btn.photo")} icon="camera" onPress={openPhoto} />
        <BigButton testID="crew-missing" label={t("crew.btn.missing")} icon="box" tone="warn" onPress={() => openText("missing_material")} />
        <BigButton testID="crew-problem" label={t("crew.btn.problem")} icon="alert" tone="bad" onPress={() => openText("problem")} />
      </View>

      {cameraError && <T tone="bad" weight="semibold">{t("crew.err.camera")}</T>}

      {mine.length > 0 && (
        <Card>
          <Row style={{ justifyContent: "space-between" }}>
            <T size={17} weight="bold">{t("crew.pending.title", { n: mine.length })}</T>
            {online && <Button small variant="ghost" label={t("crew.pending.retry")} onPress={retry} />}
          </Row>
          {mine.map((i) => (
            <View key={i.ref} style={[s.line, { borderColor: c.line }]}>
              <Icon name={i.type === "clock" ? (i.kind === "in" ? "clock" : "out") : KIND_ICON[i.kind]} size={24} color={c.warn} />
              <T style={{ flex: 1 }} weight="semibold">
                {i.type === "clock" ? t(i.kind === "in" ? "crew.btn.in" : "crew.btn.out") : (i.body || t(KIND_LABEL[i.kind]))}
              </T>
              <T tone="warn" size={14}>{hhmm(i.at, locale)} · {t("crew.pending.short")}</T>
            </View>
          ))}
        </Card>
      )}

      <Card>
        <T size={17} weight="bold">{t("crew.sentToday")}</T>
        {(sent.data?.times ?? []).map((x) => (
          <View key={x.id} style={[s.line, { borderColor: c.line }]}>
            <Icon name="clock" size={24} color={c.mint} />
            <T style={{ flex: 1 }}>
              {t("crew.time.in", { at: hhmm(x.started_at, locale) })}
              {x.ended_at ? ` · ${t("crew.time.out", { at: hhmm(x.ended_at, locale) })}` : ""}
            </T>
          </View>
        ))}
        {(sent.data?.entries ?? []).map((e) => (
          <View key={e.id} style={[s.line, { borderColor: c.line }]}>
            <Icon name={KIND_ICON[e.kind]} size={24} color={e.kind === "problem" ? c.bad : e.kind === "missing_material" ? c.warn : c.ink} />
            <T style={{ flex: 1 }}>{e.body || t(KIND_LABEL[e.kind])}</T>
            <T tone={e.status === "resolved" ? "eco" : "mut"} size={14}>{hhmm(e.happened_at, locale)} · {t(`crew.status.${e.status}`)}</T>
          </View>
        ))}
        {!sent.data?.times.length && !sent.data?.entries.length && <Note>{t("crew.sentNone")}</Note>}
      </Card>

      {composer && (
        <Composer key={composer} kind={composer} initialPhoto={firstPhoto} work={work} onClose={() => setComposer(null)}
          onSent={(pending) => toast(t("crew.toast.sent") + (pending ? ` · ${t("crew.pending.short")}` : ""))} online={online} />
      )}
    </Screen>
  );
}

/** Foto + poucas palavras. A foto da obra abre logo a câmara; falta de material e problema começam pelo texto. */
function Composer({ kind, initialPhoto, work, onClose, onSent, online }: {
  kind: EntryKind;
  initialPhoto: string | null;
  work: CrewWork;
  onClose: () => void;
  onSent: (pending: boolean) => void;
  online: boolean;
}) {
  const { t } = useI18n();
  const c = useColors();
  const me = useMe();
  const [body, setBody] = useState("");
  const [photo, setPhoto] = useState<string | null>(initialPhoto);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<MessageKey | null>(null);

  const shoot = async () => {
    const r = await takePhoto();
    if (r.ok) setPhoto(r.file.uri);
    else if (r.reason === "permission") setErr("crew.err.camera");
  };

  const title = { photo: t("crew.btn.photo"), missing_material: t("crew.btn.missing"), problem: t("crew.btn.problem") }[kind];
  const canSend = Boolean(photo || body.trim());

  const send = async () => {
    if (!canSend || !me.userId) return;
    setBusy(true);
    try {
      const ref = newRef();
      const local = photo ? await keepPhoto(photo, ref) : null;
      await enqueue({
        ref, uid: me.userId, type: "entry", workId: work.work_id, kind,
        body: body.trim().slice(0, 500) || null, photo: local, at: new Date().toISOString(),
      });
      onSent(!online);
      onClose();
    } catch {
      setErr("crew.err.save");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onClose={onClose} title={title}>
      {photo ? (
        <Image source={{ uri: photo }} style={s.preview} accessibilityLabel={t("crew.photoTaken")} />
      ) : (
        <BigButton label={t("crew.takePhoto")} icon="camera" onPress={shoot} />
      )}
      <View style={{ gap: 6 }}>
        <T weight="semibold">{t(kind === "missing_material" ? "crew.what.missing" : kind === "problem" ? "crew.what.problem" : "crew.what.photo")}</T>
        <TextInput
          value={body}
          onChangeText={setBody}
          maxLength={500}
          multiline
          autoFocus={kind !== "photo"}
          placeholder={t("crew.placeholder")}
          placeholderTextColor={c.mut}
          accessibilityLabel={t("crew.placeholder")}
          style={[s.input, { borderColor: c.ink, color: c.ink }]}
        />
        <Note>{t("crew.dictation")}</Note>
      </View>
      {err && <T tone="bad" weight="semibold">{t(err)}</T>}
      <BigButton testID="crew-send" label={t("crew.send")} icon="send" tone="primary" onPress={send} disabled={!canSend || busy} />
    </Sheet>
  );
}

const s = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  banner: { borderWidth: 2, borderRadius: 12, padding: 12 },
  line: { flexDirection: "row", alignItems: "center", gap: 10, borderTopWidth: 1, paddingTop: 10, flexWrap: "wrap" },
  preview: { width: "100%", aspectRatio: 4 / 3, borderRadius: 12 },
  input: { borderWidth: 2, borderRadius: 12, padding: 14, minHeight: 96, fontSize: 19, fontFamily: FONT.regular, textAlignVertical: "top" },
});
