import { View } from "react-native";
import { contractLabel, payLabel, startLabel, tradesTitle, type OfferRow } from "@easyhouse/shared";
import { useI18n } from "@/lib/i18n";
import { useCatalog } from "@/lib/catalog";
import { Badge, Card, Row, T } from "@/components/ui";

/** Cartão simples de uma oferta (igual à web): ofício e vagas, concelho, salário, contrato, início, inclui, selo. */
export function OfferCard({ o, onPress }: { o: OfferRow; onPress: () => void }) {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  return (
    <Card onPress={onPress}>
      <T weight="bold" size={17}>{tradesTitle(cat, t, o)}</T>
      <T tone="mut" size={14}>{o.concelho_name} · {o.district_name}</T>
      <T weight="bold" size={18} style={{ marginVertical: 4 }}>{payLabel(t, locale, o)}</T>
      <T tone="mut" size={14}>{contractLabel(t, o)} · {startLabel(t, locale, o.start_date)}</T>
      <View style={{ marginTop: 8 }}>
        <Row style={{ flexWrap: "wrap" }} gap={6}>
          {o.include_keys.map((k) => <Badge key={k} label={cat.label("job_includes", k)} />)}
          <Badge kind="ver" label={t("work.offer.verified")} />
          {o.my_response_status ? <Badge kind="cg" label={t("work.offer.applied")} /> : null}
        </Row>
      </View>
    </Card>
  );
}
