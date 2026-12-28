import { useState } from "react";
import { Linking, View } from "react-native";
import { useRouter } from "expo-router";
import { SUPPORT_LINE } from "@easyhouse/shared";
import { useI18n } from "@/lib/i18n";
import { useCatalog } from "@/lib/catalog";
import { useLoad } from "@/lib/live";
import { useColors } from "@/lib/theme";
import { getServicesCatalog, listProfessionalCards, type ProfessionalCard } from "@/lib/data/services";
import { eur } from "@/lib/data/services-labels";
import { createBooking } from "@/lib/actions/services";
import { Stars } from "@/components/services/bits";
import { Button, Chip, H1, H2, Item, List, Loading, Note, Row, Screen, T, useToast } from "@/components/ui";

// /servicos/cliente/urgencia — V.serv_cliente_urgencia (UrgencyView da web):
// tipo de urgência → o que fazer já → quem pode ir agora → Chamar agora; sem ninguém → linha de apoio.
export default function Urgency() {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const c = useColors();
  const router = useRouter();
  const toast = useToast();
  const { data, loading, error, reload, refresh, refreshing } = useLoad(async () => {
    const [catalog, pros] = await Promise.all([getServicesCatalog(), listProfessionalCards()]);
    return { urgencies: catalog.urgencies, pros };
  });
  const [picked, setPicked] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  if (loading || error || !data) return <Loading error={error} onRetry={reload} />;
  const type = picked || data.urgencies[0]?.key || "";
  const category = data.urgencies.find((u) => u.key === type)?.category_key;
  const list = data.pros
    .filter((p) => p.status === "active" && p.accepts_emergencies && p.category_key === category)
    .sort((a, b) => (a.response_minutes ?? 999) - (b.response_minutes ?? 999));

  const call = async (p: ProfessionalCard) => {
    setErr("");
    setBusy(p.id);
    const res = await createBooking({ professionalId: p.id, kind: "urgent", urgencyKey: type, description: t("services.urgentDescription") });
    setBusy(null);
    if (!res.ok) return setErr(t(res.error));
    toast(t("services.toast.urgentCalled", { name: p.name }));
    router.navigate("/servicos/cliente/servicos");
  };

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <H1>{t("services.urgentTitlePage")}</H1>
      <T tone="mut">{t("services.urgentIntro")}</T>
      <Row gap={6}>
        {data.urgencies.map((u) => <Chip key={u.key} label={cat.label("urgency_types", u.key)} selected={u.key === type} onPress={() => setPicked(u.key)} />)}
      </Row>
      <View style={{ borderWidth: 1, borderColor: "transparent", backgroundColor: c.warnb, borderRadius: 12, padding: 16, gap: 6 }}>
        <H2>{t("services.whileYouWait")}</H2>
        {[1, 2, 3].map((i) => <T key={i}>{i}. {cat.text("urgency_types", type, `tip${i}`)}</T>)}
        <Note tone="warn">{t("services.call112")}</Note>
      </View>
      <H2>{t("services.availableNow")}</H2>
      {list.length ? (
        <List>
          {list.map((p, i) => (
            <Item key={p.id} last={i === list.length - 1}>
              <Row><T weight="bold">{p.name}</T><Stars rating={p.rating} /></Row>
              <Note>{t("services.urgentMeta", {
                place: p.municipality,
                min: (p.response_minutes ?? 30) + 25,
                hour: eur(p.hourly_rate_cents, locale),
                callout: eur(p.callout_cents, locale),
              })}</Note>
              <Button label={t("services.callNow")} busy={busy === p.id} disabled={busy !== null} onPress={() => call(p)} style={{ alignSelf: "flex-start" }} />
            </Item>
          ))}
        </List>
      ) : (
        <>
          <Note>{t("services.nobodyNow")}</Note>
          <Button variant="ghost" label={`${t("help.line")}: ${SUPPORT_LINE.phone}`}
            onPress={() => Linking.openURL(`tel:${SUPPORT_LINE.phone.replace(/\s/g, "")}`)} />
        </>
      )}
      {err ? <T tone="bad">{err}</T> : null}
    </Screen>
  );
}
