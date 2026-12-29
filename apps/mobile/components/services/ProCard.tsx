import { View } from "react-native";
import type { ProfessionalCard } from "@/lib/data/services";
import { eur, responseLabel, slotLabel } from "@/lib/data/services-labels";
import { useI18n } from "@/lib/i18n";
import { Button, Card, KV, Row, T } from "@/components/ui";
import { Avatar, ProBadges, Stars } from "./bits";
import { useCatalog } from "@/lib/catalog";

/** pcard(p) do protótipo. `onOpen` ausente = pré-visualização (Perfil e preços). */
export function ProCard({ pro, onOpen }: { pro: ProfessionalCard; onOpen?: () => void }) {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  return (
    <Card>
      <Row style={{ flexWrap: "nowrap" }} gap={10}>
        <Avatar name={pro.name} small />
        <View style={{ flex: 1 }}>
          <T weight="bold" size={16.5}>{pro.name}</T>
          <T size={14} tone="mut">{cat.label("service_categories", pro.category_key)} · {pro.municipality}</T>
        </View>
      </Row>
      <ProBadges active={pro.status === "active"} urgent={pro.accepts_emergencies} />
      <Row>
        <Stars rating={pro.rating} />
        <T size={14} tone="mut">{t("services.jobsResponds", { n: pro.jobs_count, resp: responseLabel(t, pro.response_minutes) })}</T>
      </Row>
      <KV items={[
        { label: t("services.hour"), value: eur(pro.hourly_rate_cents, locale) },
        { label: t("services.callout"), value: eur(pro.callout_cents, locale) },
        { label: t("services.slot"), value: pro.slots[0] ? slotLabel(t, locale, pro.slots[0].starts_at) : "—" },
      ]} />
      <Button label={t("services.viewAndBook")} onPress={onOpen ?? (() => {})} disabled={!onOpen} />
    </Card>
  );
}
