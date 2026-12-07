import { useState } from "react";
import { PRICE_FACTORS } from "@easyhouse/shared";
import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { getMyProfessional } from "@/lib/data/services";
import { saveProfessionalProfile } from "@/lib/actions/services";
import { Select } from "@/components/Select";
import { ProCard } from "@/components/services/ProCard";
import { Button, Check, Empty, Field, H1, Loading, Panel, Screen, T, useToast } from "@/components/ui";

// /servicos/profissional/perfil — V.serv_profissional_perfilp: €/h, deslocação, ajuste aos preços fechados,
// "Aceito urgências hoje"; "Como os clientes o veem" (o próprio cartão).
const FACTOR_LABEL: Record<number, `${string}.${string}`> = { 0.9: "services.factor.below", 1: "services.factor.reference", 1.1: "services.factor.above" };

export default function Profile() {
  const { t } = useI18n();
  const toast = useToast();
  const { data: pro, loading, error, reload, refresh, refreshing } = useLoad(getMyProfessional);
  const [h, setH] = useState("");
  const [d, setD] = useState("");
  const [u, setU] = useState(false);
  const [f, setF] = useState("1");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  // Quando o perfil carrega (ou volta a ser lido), o formulário é preenchido com ele, durante o render.
  const [filledFrom, setFilledFrom] = useState<typeof pro>(null);
  if (pro && pro !== filledFrom) {
    setFilledFrom(pro);
    setH(String(pro.hourly_rate_cents / 100));
    setD(String(pro.callout_cents / 100));
    setU(pro.accepts_emergencies);
    setF(String(pro.price_factor));
  }

  if (loading || error) return <Loading error={error} onRetry={reload} />;
  if (!pro) return <Screen><Empty icon="user" title={t("services.noProfile")} body={t("services.noProfileBody")} /></Screen>;

  const save = async () => {
    setErr("");
    setBusy(true);
    const res = await saveProfessionalProfile({
      hourlyEur: Number(h.replace(",", ".")), calloutEur: Number(d.replace(",", ".")), acceptsEmergencies: u, priceFactor: Number(f),
    });
    setBusy(false);
    if (!res.ok) return setErr(t(res.error));
    toast(t("services.toast.profileSaved"));
    reload();
  };

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <H1>{t("tab.services.professional.perfil")}</H1>
      <T tone="mut">{t("services.profileIntro")}</T>
      <Panel>
        <Field label={t("services.hourlyEur")} value={h} onChangeText={setH} keyboardType="decimal-pad" />
        <Field label={t("services.calloutEur")} value={d} onChangeText={setD} keyboardType="decimal-pad" />
        <Check label={t("services.acceptUrgent")} checked={u} onChange={setU} />
        <Select label={t("services.priceAdjust")} value={f} onChange={setF}
          options={PRICE_FACTORS.map((v) => ({ value: String(v), label: t(FACTOR_LABEL[v]!) }))} />
        {err ? <T tone="bad">{err}</T> : null}
        <Button label={t("services.save")} busy={busy} onPress={save} style={{ alignSelf: "flex-start" }} />
      </Panel>
      <Panel title={t("services.howClientsSee")} tint>
        <ProCard pro={pro} />
      </Panel>
    </Screen>
  );
}
