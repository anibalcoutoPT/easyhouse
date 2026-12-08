import { useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import type { EntryKind } from "@easyhouse/shared";
import type { MessageKey } from "@easyhouse/i18n";
import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { useColors } from "@/lib/theme";
import { errKey, myWorks, saveDiary, setEntryStatus, setTodayTask, workToday, type WorkToday } from "@/lib/data/site";
import { Sheet } from "@/components/Sheet";
import { BigButton } from "@/components/site/BigButton";
import { Badge, Button, Card, Check, Empty, Field, H1, Loading, Note, Panel, Row, Screen, T, useToast } from "@/components/ui";

// /construir/construtor/hoje?obra= — "Hoje na obra" (ecrã 3): presenças, fotos, faltas de material e problemas
// (Visto / Resolvido), a tarefa do dia para a equipa e "Fazer diário de hoje": junta as entradas num rascunho
// editável e deixa escolher o que se partilha com a família.

const KIND_BADGE: Record<EntryKind, "warn" | "bad" | undefined> = { photo: undefined, missing_material: "warn", problem: "bad" };

function hhmm(iso: string, locale: string) {
  return new Date(iso).toLocaleTimeString(locale === "en" ? "en-GB" : "pt-PT", { hour: "2-digit", minute: "2-digit" });
}

export default function TodayOnSite() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const { obra } = useLocalSearchParams<{ obra?: string }>();
  const works = useLoad(myWorks, []);
  const work = works.data?.find((w) => w.work_id === obra) ?? works.data?.find((w) => w.active);
  const day = useLoad(async () => (work ? workToday(work.work_id) : null), [work?.work_id]);
  const [task, setTask] = useState<string | null>(null);
  const [diary, setDiary] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (works.loading || day.loading) return <Loading />;
  if (works.error || day.error) return <Loading error={works.error ?? day.error} onRetry={() => { works.reload(); day.reload(); }} />;
  if (!work || !day.data) return <Screen><Empty icon="build" title={t("site.noWorks.title")} /></Screen>;
  const d = day.data;

  const mark = async (id: string, status: "seen" | "resolved") => {
    try {
      await setEntryStatus(id, status);
      toast(t(status === "seen" ? "site.today.markedSeen" : "site.today.markedResolved"));
      day.reload();
    } catch (e) {
      setErr(t(errKey(e) as MessageKey));
    }
  };

  const saveTask = async () => {
    try {
      await setTodayTask(work.work_id, task ?? "");
      toast(t("site.today.taskSaved"));
      works.reload();
    } catch (e) {
      setErr(t(errKey(e) as MessageKey));
    }
  };

  return (
    <Screen onRefresh={() => { works.refresh(); day.refresh(); }} refreshing={day.refreshing}>
      <View>
        <Note>{work.title}</Note>
        <H1>{t("site.today.title")}</H1>
      </View>

      <BigButton testID="make-diary" label={t(d.diary ? "site.diary.edit" : "site.diary.cta")} icon="doc" tone="primary"
        onPress={() => setDiary(true)} disabled={!work.writable} />
      {d.diary?.shared_with_family && <Badge kind="eco" label={t("site.diary.sharedBadge")} />}
      {err && <T tone="bad">{err}</T>}

      <Panel title={t("site.today.taskForCrew")}>
        <Field label={t("site.today.task")} value={task ?? work.today_task ?? ""} onChangeText={setTask} maxLength={200} />
        <Button small variant="ghost" label={t("site.today.saveTask")} onPress={saveTask} style={{ alignSelf: "flex-start" }} disabled={!work.writable} />
      </Panel>

      <Panel title={t("site.today.attendance")}>
        {d.times.length === 0 && <Note>{t("site.today.noAttendance")}</Note>}
        {d.times.map((x) => (
          <Row key={x.id} style={{ justifyContent: "space-between" }}>
            <T weight="semibold">{x.name}</T>
            <T tone="mut">{hhmm(x.started_at, locale)} – {x.ended_at ? hhmm(x.ended_at, locale) : t("site.today.stillHere")}</T>
          </Row>
        ))}
      </Panel>

      {d.entries.length === 0 && <Empty icon="inbox" title={t("site.today.noEntries")} />}
      {d.entries.map((e) => (
        <Card key={e.id}>
          <Row style={{ justifyContent: "space-between" }}>
            <Badge kind={KIND_BADGE[e.kind]} label={t(`crew.kind.${e.kind}` as MessageKey)} />
            <Note>{e.author_name} · {hhmm(e.happened_at, locale)}</Note>
          </Row>
          {e.photo_path && d.urls[e.photo_path] ? <Image source={{ uri: d.urls[e.photo_path] }} style={s.photo} accessibilityLabel={e.body ?? t("crew.kind.photo")} /> : null}
          {e.body ? <T size={17}>{e.body}</T> : null}
          {e.kind !== "photo" && (
            <Row>
              <T tone={e.status === "resolved" ? "eco" : e.status === "seen" ? "mut" : "warn"} weight="semibold">{t(`site.entryStatus.${e.status}` as MessageKey)}</T>
              {e.status === "new" && <Button small variant="ghost" label={t("site.today.seen")} onPress={() => mark(e.id, "seen")} />}
              {e.status !== "resolved" && <Button small label={t("site.today.resolved")} onPress={() => mark(e.id, "resolved")} />}
            </Row>
          )}
        </Card>
      ))}

      {diary && <DiarySheet workId={work.work_id} day={d} onClose={() => setDiary(false)} onSaved={() => { day.reload(); toast(t("site.diary.saved")); }} />}
    </Screen>
  );
}

/** Rascunho do diário a partir das entradas de hoje; o construtor edita e escolhe o que a família vê. */
function DiarySheet({ workId, day, onClose, onSaved }: { workId: string; day: WorkToday; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const c = useColors();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todays = day.entries.filter((e) => new Date(e.happened_at) >= today);
  const names = [...new Set(day.times.map((x) => x.name).filter(Boolean))];
  const draftDone = todays.filter((e) => e.kind === "photo" && e.body).map((e) => e.body).join(". ");
  const draftProblems = todays.filter((e) => e.kind !== "photo" && e.body).map((e) => e.body).join(". ");
  const photos = [...new Set([
    ...todays.filter((e) => e.photo_path).map((e) => e.photo_path as string),
    ...(day.diary?.photos ?? []).map((p) => p.photo_path),
  ])];
  const sharedBefore = new Map((day.diary?.photos ?? []).map((p) => [p.photo_path, p.shared]));

  const [done, setDone] = useState(day.diary?.work_done ?? draftDone);
  const [who, setWho] = useState(day.diary?.who_present ?? names.join(", "));
  const [problems, setProblems] = useState(day.diary?.problems ?? draftProblems);
  const [share, setShare] = useState(day.diary?.shared_with_family ?? false);
  const [chosen, setChosen] = useState<Record<string, boolean>>(
    Object.fromEntries(photos.map((p) => [p, sharedBefore.get(p) ?? todays.some((e) => e.photo_path === p && e.kind === "photo")])),
  );
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    try {
      await saveDiary(workId, {
        work_done: done, who_present: who, problems, shared_with_family: share,
        photos: photos.map((p) => ({ photo_path: p, shared: Boolean(chosen[p]) })),
      });
      onSaved();
      onClose();
    } catch (e) {
      setErr(t(errKey(e) as MessageKey));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onClose={onClose} title={t("site.diary.title")}>
      <Field label={t("site.diary.workDone")} value={done} onChangeText={setDone} multiline maxLength={2000} />
      <Field label={t("site.diary.who")} value={who} onChangeText={setWho} maxLength={500} />
      <Field label={t("site.diary.problems")} value={problems} onChangeText={setProblems} multiline maxLength={1000} />
      {photos.length > 0 && <T weight="semibold">{t("site.diary.photosToShare")}</T>}
      <View style={s.grid}>
        {photos.map((p) => (
          <Pressable key={p} onPress={() => setChosen((x) => ({ ...x, [p]: !x[p] }))} accessibilityRole="checkbox"
            accessibilityState={{ checked: Boolean(chosen[p]) }} style={[s.thumbBox, { borderColor: chosen[p] ? c.mint : c.line2 }]}>
            {day.urls[p] ? <Image source={{ uri: day.urls[p] }} style={s.thumb} /> : <View style={[s.thumb, { backgroundColor: c.pan }]} />}
            <T size={13} weight="semibold" tone={chosen[p] ? "eco" : "mut"} center>{t(chosen[p] ? "site.diary.photoShared" : "site.diary.photoPrivate")}</T>
          </Pressable>
        ))}
      </View>
      <Check label={t("site.diary.share")} checked={share} onChange={setShare} />
      <Note>{t("site.diary.shareNote")}</Note>
      {err && <T tone="bad">{err}</T>}
      <BigButton testID="diary-save" label={t("site.diary.save")} icon="check" tone="primary" onPress={save} disabled={busy} />
    </Sheet>
  );
}

const s = StyleSheet.create({
  photo: { width: "100%", aspectRatio: 4 / 3, borderRadius: 10 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  thumbBox: { width: "47%", borderWidth: 2, borderRadius: 10, padding: 6, gap: 4 },
  thumb: { width: "100%", aspectRatio: 1, borderRadius: 6 },
});
