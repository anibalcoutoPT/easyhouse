import { useState } from "react";
import { View } from "react-native";
import { parseEurToCents, formatEur } from "@easyhouse/shared";
import type { MessageKey } from "@easyhouse/i18n";
import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { apiFetch } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { errKey, myCrew, myWorks, setCrewActive, setCrewAssignment, type CrewRow, type MyWork } from "@/lib/data/site";
import { Sheet } from "@/components/Sheet";
import { BigButton } from "@/components/site/BigButton";
import { ProNotice } from "@/components/site/bits";
import { Badge, Button, Card, Check, Chip, Empty, Field, H1, Loading, Note, Panel, Row, Screen, T, useToast } from "@/components/ui";

// /construir/construtor/equipa — "A minha equipa" (ecrã 5): criar pessoa (nome + PIN gerado), repor PIN, desativar,
// associar a obras. O PIN aparece uma vez; a pessoa entra na app com o código do construtor + PIN.

async function teamCode(): Promise<string> {
  const { data } = await supabase.from("builders").select("team_code").limit(1).maybeSingle();
  return (data?.team_code as string | undefined) ?? "";
}

export default function MyCrew() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const data = useLoad(async () => {
    const [crew, works, code] = await Promise.all([myCrew(), myWorks(), teamCode()]);
    return { crew, works: works.filter((w) => w.active), code };
  }, []);
  const [adding, setAdding] = useState(false);
  const [shownPin, setShownPin] = useState<{ name: string; pin: string } | null>(null);
  const [limit, setLimit] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (data.loading || data.error) return <Loading error={data.error} onRetry={data.reload} />;
  const { crew, works, code } = data.data!;

  const resetPin = async (m: CrewRow) => {
    const res = await apiFetch<{ pin: string }>(`/api/obra/equipa/${m.id}/pin`, { body: {} });
    if (!res.ok) return setErr(t(res.error === "http" ? "site.err.generic" : (`mobile.api.${res.error}` as MessageKey)));
    setShownPin({ name: m.name, pin: res.data.pin });
  };

  const toggleActive = async (m: CrewRow) => {
    try {
      await setCrewActive(m.id, !m.active);
      toast(t(m.active ? "site.crew.deactivated" : "site.crew.activated"));
      data.reload();
    } catch (e) {
      const k = errKey(e);
      if (k === "plan.err.limitCrew") setLimit(true);
      else setErr(t(k as MessageKey));
    }
  };

  const toggleWork = async (m: CrewRow, w: MyWork) => {
    try {
      await setCrewAssignment(m.id, w.work_id, !m.work_ids.includes(w.work_id));
      data.reload();
    } catch (e) {
      setErr(t(errKey(e) as MessageKey));
    }
  };

  return (
    <Screen onRefresh={data.refresh} refreshing={data.refreshing}>
      <View>
        <H1>{t("site.crew.title")}</H1>
        <T tone="mut">{t("site.crew.lead")}</T>
      </View>
      <Panel tint>
        <Note>{t("site.crew.code")}</Note>
        <T size={28} weight="black" style={{ letterSpacing: 2 }}>{code}</T>
        <Note>{t("site.crew.codeHelp")}</Note>
      </Panel>
      {limit && <ProNotice messageKey="plan.err.limitCrew" />}
      <BigButton testID="add-crew" label={t("site.crew.add")} icon="plus" tone="primary" onPress={() => setAdding(true)} />
      {err && <T tone="bad">{err}</T>}
      {crew.length === 0 && <Empty icon="users" title={t("site.crew.none")} />}
      {crew.map((m) => (
        <Card key={m.id} style={!m.active ? { opacity: 0.6 } : undefined}>
          <Row style={{ justifyContent: "space-between" }}>
            <T size={18} weight="bold">{m.name}</T>
            <Row>
              {m.lead && <Badge kind="ver" label={t("site.crew.leadBadge")} />}
              {!m.active && <Badge kind="bad" label={t("site.crew.inactive")} />}
            </Row>
          </Row>
          <Note>{t("site.crew.cost", { cost: formatEur(m.hourly_cost_cents, locale) })}</Note>
          {m.active && works.length > 0 && (
            <>
              <T size={14} weight="semibold">{t("site.crew.works")}</T>
              <Row>{works.map((w) => <Chip key={w.work_id} label={w.title} selected={m.work_ids.includes(w.work_id)} onPress={() => toggleWork(m, w)} />)}</Row>
            </>
          )}
          <Row>
            {m.active && <Button small variant="ghost" label={t("site.crew.resetPin")} onPress={() => resetPin(m)} />}
            <Button small variant={m.active ? "bad" : "ghost"} label={t(m.active ? "site.crew.deactivate" : "site.crew.activate")} onPress={() => toggleActive(m)} />
          </Row>
        </Card>
      ))}

      {adding && (
        <AddPerson works={works} onClose={() => setAdding(false)} onLimit={() => { setAdding(false); setLimit(true); }}
          onCreated={(name, pin) => { setAdding(false); setShownPin({ name, pin }); data.reload(); }} />
      )}
      {shownPin && (
        <Sheet open onClose={() => setShownPin(null)} title={t("site.crew.pinTitle", { name: shownPin.name })}>
          <T>{t("site.crew.pinBody")}</T>
          <Panel tint>
            <Note>{t("site.crew.code")}</Note>
            <T size={26} weight="black" style={{ letterSpacing: 2 }}>{code}</T>
            <Note>{t("crew.login.pin")}</Note>
            <T size={40} weight="black" style={{ letterSpacing: 8 }}>{shownPin.pin}</T>
          </Panel>
          <Note tone="warn">{t("site.crew.pinOnce")}</Note>
          <Button label={t("common.close")} onPress={() => setShownPin(null)} />
        </Sheet>
      )}
    </Screen>
  );
}

function AddPerson({ works, onClose, onCreated, onLimit }: {
  works: MyWork[];
  onClose: () => void;
  onCreated: (name: string, pin: string) => void;
  onLimit: () => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [lead, setLead] = useState(false);
  const [cost, setCost] = useState("");
  const [workIds, setWorkIds] = useState<string[]>(works.length === 1 ? [works[0]!.work_id] : []);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const create = async () => {
    if (!name.trim()) return setErr(t("site.crew.needName"));
    const hourlyCostCents = cost ? parseEurToCents(cost) : 0;
    if (hourlyCostCents === null) return setErr(t("site.err.value"));
    setBusy(true);
    const res = await apiFetch<{ id: string; pin: string }>("/api/obra/equipa", { body: { name: name.trim(), lead, hourlyCostCents, workIds } });
    setBusy(false);
    if (res.ok) return onCreated(name.trim(), res.data.pin);
    if (res.error === "http" && res.status === 402) return onLimit();
    setErr(t(res.error === "http" ? "site.err.generic" : (`mobile.api.${res.error}` as MessageKey)));
  };

  return (
    <Sheet open onClose={onClose} title={t("site.crew.add")}>
      <Field label={t("site.crew.name")} value={name} onChangeText={setName} maxLength={80} autoFocus />
      <Check label={t("site.crew.isLead")} checked={lead} onChange={setLead} />
      <Field label={t("site.crew.hourlyCost")} value={cost} onChangeText={setCost} keyboardType="decimal-pad" placeholder="0,00" />
      <Note>{t("site.crew.costPrivate")}</Note>
      {works.length > 0 && <T size={14} weight="semibold">{t("site.crew.works")}</T>}
      <Row>
        {works.map((w) => (
          <Chip key={w.work_id} label={w.title} selected={workIds.includes(w.work_id)}
            onPress={() => setWorkIds((x) => (x.includes(w.work_id) ? x.filter((y) => y !== w.work_id) : [...x, w.work_id]))} />
        ))}
      </Row>
      {err && <T tone="bad" weight="semibold">{err}</T>}
      <BigButton label={t("site.crew.create")} icon="check" tone="primary" onPress={create} disabled={busy} />
    </Sheet>
  );
}
