import { useState } from "react";
import { View } from "react-native";
import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { partyWorks } from "@/lib/data/site";
import { Badge, Card, Empty, H1, Loading, Note, Row, Screen, T } from "@/components/ui";
import { PartyWorkPanels } from "./PartyWork";

// "Obras" da mediadora e da fiscal: escolher a obra e ver trabalhos a mais (com alerta 3+ dias) e diário partilhado.
export function PartyWorksScreen() {
  const { t } = useI18n();
  const works = useLoad(partyWorks, []);
  const [sel, setSel] = useState<string | null>(null);
  if (works.loading || works.error) return <Loading error={works.error} onRetry={works.reload} />;
  const list = works.data ?? [];
  const current = list.find((w) => w.work_id === sel) ?? list[0];
  return (
    <Screen onRefresh={works.refresh} refreshing={works.refreshing}>
      <View>
        <H1>{t("site.party.title")}</H1>
        <T tone="mut">{t("site.party.sub")}</T>
      </View>
      {list.length === 0 && <Empty icon="build" title={t("site.party.none")} />}
      {list.map((w) => (
        <Card key={w.work_id} tint={w.work_id === current?.work_id} onPress={() => setSel(w.work_id)}>
          <T weight="bold">{w.family_name}</T>
          <Note>{w.title} · {w.builder_name}</Note>
          <Row>
            {w.stale_change_orders > 0 && <Badge kind="bad" label={t("site.extra.staleBadge")} />}
            {w.pending_change_orders > 0 && <Badge kind="warn" label={t("site.extra.pending", { n: w.pending_change_orders })} />}
          </Row>
        </Card>
      ))}
      {current && <PartyWorkPanels key={current.work_id} w={current} canDecide={false} />}
    </Screen>
  );
}
