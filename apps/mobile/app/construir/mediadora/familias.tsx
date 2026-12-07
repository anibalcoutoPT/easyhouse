import { useState } from "react";
import { View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { JOURNEY_PHASES } from "@easyhouse/shared";
import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { getMediatorPortfolio } from "@/lib/data/casa";
import { dayMonth } from "@/lib/data/build-labels";
import { advanceStage, clearAlert, createTask } from "@/lib/actions/build";
import { Sheet } from "@/components/Sheet";
import { Journey, familyAlert, familyNext } from "@/components/build/bits";
import { Avatar } from "@/components/services/bits";
import { Badge, Button, Chip, Field, H1, H2, Loading, Note, Panel, Row, Screen, T, useToast } from "@/components/ui";

// /construir/mediadora/familias — V.casa_mediador_carteira: famílias, alertas, percurso, próxima ação,
// Nova tarefa, Avançar fase, Mensagens e Marcar alerta tratado.
export default function Portfolio() {
  const { t } = useI18n();
  const { data, loading, error, reload, refresh, refreshing } = useLoad(getMediatorPortfolio);
  if (loading || error || !data) return <Loading error={error} onRetry={reload} />;
  const alerts = data.filter((f) => familyAlert(t, f)).length;

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <H1>{t("build.med.title")}</H1>
      <T tone="mut">
        {t(data.length === 1 ? "build.med.families.one" : "build.med.families.other", { n: data.length })}{" "}
        {t(alerts === 1 ? "build.med.alerts.one" : "build.med.alerts.other", { n: alerts })}
      </T>
      {data.map((f) => {
        const alert = familyAlert(t, f);
        return (
          <Panel key={f.id}>
            <Row style={{ flexWrap: "nowrap" }} gap={10}>
              <Avatar name={f.name} small />
              <View style={{ flex: 1 }}>
                <H2>{f.name}</H2>
                <Note>{f.municipality}, {f.district} · {t("build.med.phase", { n: f.stage + 1, phase: t(`build.phase.${JOURNEY_PHASES[f.stage] ?? "meet"}`) })}</Note>
              </View>
            </Row>
            {alert && <Badge kind="warn" label={alert} />}
            <Journey stage={f.stage} />
            <T><T weight="bold">{t("build.med.next")}</T> {familyNext(t, f)}</T>
            <FamilyButtons family={{ id: f.id, name: f.name, stage: f.stage, unread: f.unread, hasAlert: !!alert }} onDone={reload} />
          </Panel>
        );
      })}
      {!data.length && <Note>{t("build.med.none")}</Note>}
    </Screen>
  );
}

const DUE_DAYS = [0, 3, 7, 14] as const;

function FamilyButtons({ family, onDone }: { family: { id: string; name: string; stage: number; unread: number; hasAlert: boolean }; onDone: () => void }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [owner, setOwner] = useState<"family" | "mediator">("family");
  const [dueDays, setDueDays] = useState<number>(0);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<{ ok: true } | { ok: false; error: `${string}.${string}` }>, ok: string) => {
    setBusy(true);
    const res = await fn();
    setBusy(false);
    if (!res.ok) return setErr(t(res.error));
    setErr("");
    toast(ok);
    onDone();
  };

  const dueIso = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  return (
    <View style={{ gap: 8 }}>
      <Row>
        <Button label={t("build.med.newTask")} onPress={() => { setErr(""); setOpen(true); }} />
        <Button variant="ghost" disabled={busy || family.stage >= 5} label={t("build.med.advance")}
          onPress={() => run(() => advanceStage(family.id), t("build.toast.phaseAdvanced", { name: family.name }))} />
        <Button variant="ghost" label={family.unread ? t("build.med.messagesUnread", { n: family.unread }) : t("build.med.messages")}
          onPress={() => router.navigate(`/construir/mediadora/mensagens?f=${family.id}` as Href)} />
        {family.hasAlert && (
          <Button variant="ghost" disabled={busy} label={t("build.med.clearAlert")}
            onPress={() => run(() => clearAlert(family.id), t("build.toast.alertCleared"))} />
        )}
      </Row>
      {!open && err ? <T tone="bad">{err}</T> : null}

      <Sheet open={open} onClose={() => setOpen(false)} title={t("build.task.newFor", { name: family.name })}>
        <Field label={t("build.task.title")} value={title} onChangeText={setTitle} placeholder={t("build.task.placeholder")} maxLength={200} />
        <T weight="semibold" size={14}>{t("build.task.who")}</T>
        <Row gap={6}>
          <Chip label={t("build.task.whoFamily")} selected={owner === "family"} onPress={() => setOwner("family")} />
          <Chip label={t("build.task.whoMe")} selected={owner === "mediator"} onPress={() => setOwner("mediator")} />
        </Row>
        <T weight="semibold" size={14}>{t("build.task.due")}</T>
        <Row gap={6}>
          {DUE_DAYS.map((n) => (
            <Chip key={n} selected={dueDays === n} onPress={() => setDueDays(n)}
              label={n ? dayMonth(`${dueIso(n)}T12:00:00Z`, locale) : "—"} />
          ))}
        </Row>
        {err ? <T tone="bad">{err}</T> : null}
        <Button label={t("build.task.add")} busy={busy} onPress={async () => {
          setBusy(true);
          const res = await createTask({ familyId: family.id, title, owner, due: dueDays ? dueIso(dueDays) : "" });
          setBusy(false);
          if (!res.ok) return setErr(t(res.error));
          setOpen(false);
          setTitle("");
          setDueDays(0);
          setErr("");
          toast(t("build.toast.taskAdded", { name: family.name }));
          onDone();
        }} />
      </Sheet>
    </View>
  );
}
