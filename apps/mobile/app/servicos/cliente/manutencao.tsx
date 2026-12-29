import { useState } from "react";
import { View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { useColors } from "@/lib/theme";
import { listMaintenance } from "@/lib/data/services";
import { scheduleMaintenance } from "@/lib/actions/services";
import { CategoryIcon } from "@/components/services/bits";
import { Badge, Button, Empty, H1, Item, List, Loading, Note, Panel, Row, Screen, T, useToast } from "@/components/ui";
import { useCatalog } from "@/lib/catalog";

// /servicos/cliente/manutencao — V.serv_cliente_casa: lembretes sazonais → Marcar agora (abre Procurar
// filtrado pela profissão); CTA "Casa construída com a EasyHouse?" → área Construir.
export default function Maintenance() {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const c = useColors();
  const router = useRouter();
  const toast = useToast();
  const { data, loading, error, reload, refresh, refreshing } = useLoad(listMaintenance);
  const [busy, setBusy] = useState<string | null>(null);

  if (loading || error || !data) return <Loading error={error} onRetry={reload} />;
  const month = (d: string) => {
    const s = new Date(`${d}T12:00:00Z`).toLocaleDateString(locale === "en" ? "en-GB" : "pt-PT", { month: "long", year: "numeric" }).replace(" de ", " ");
    return s.charAt(0).toUpperCase() + s.slice(1);
  };

  const schedule = async (id: string, category: string, title: string) => {
    setBusy(id);
    const res = await scheduleMaintenance(id);
    setBusy(null);
    if (!res.ok) return toast(t(res.error));
    toast(t("services.toast.chooseFor", { title }));
    router.navigate(`/servicos/cliente/procurar?cat=${encodeURIComponent(category)}` as Href);
  };

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <H1>{t("tab.services.client.manutencao")}</H1>
      <T tone="mut">{t("services.maintIntro")}</T>
      {data.length ? (
        <List>
          {data.map((m, i) => {
            const title = t(`maint.${m.title_key}`);
            return (
              <Item key={m.id} last={i === data.length - 1}>
                <Row style={{ flexWrap: "nowrap" }} gap={10}>
                  <View style={{ padding: 8, borderRadius: 8, backgroundColor: c.pan }}><CategoryIcon category={m.category_key} /></View>
                  <View style={{ flex: 1 }}>
                    <T weight="bold">{title}</T>
                    <Note>{month(m.due_month)} · {cat.label("service_categories", m.category_key)}</Note>
                  </View>
                </Row>
                {m.status === "to_schedule" ? (
                  <Button small label={t("services.bookNow")} busy={busy === m.id} onPress={() => schedule(m.id, m.category_key, title)} style={{ alignSelf: "flex-start" }} />
                ) : m.status === "done" ? (
                  <Badge kind="eco" label={t("services.maint.done")} />
                ) : m.status === "booked" ? (
                  <Badge kind="ver" label={t("services.maint.booked")} />
                ) : (
                  <Badge label={t("services.maint.reminder")} />
                )}
              </Item>
            );
          })}
        </List>
      ) : <Empty icon="wrench" title={t("services.maint.empty")} />}
      <Panel title={t("services.builtWithUs")}>
        <Note>{t("services.builtWithUsBody")}</Note>
        <Button variant="ghost" label={t("services.seeBuild")} onPress={() => router.navigate("/construir")} style={{ alignSelf: "flex-start" }} />
      </Panel>
    </Screen>
  );
}
