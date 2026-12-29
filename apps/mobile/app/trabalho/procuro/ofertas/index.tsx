import { useState } from "react";
import { useRouter, type Href } from "expo-router";
import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { canSeeSubcontracts, offersForMe } from "@/lib/data/work";
import { OfferCard } from "@/components/work/OfferCard";
import { Button, Chip, Empty, H1, Loading, Row, Screen, T } from "@/components/ui";

// /trabalho/procuro/ofertas — Ofertas para mim (offers_for_me). Filtro emprego/subempreitada só para quem trabalha
// por conta própria com verificação e IMPIC.
type Filter = "all" | "employment" | "subcontract";

export default function Offers() {
  const { t } = useI18n();
  const router = useRouter();
  const { data, loading, error, reload, refresh, refreshing } = useLoad(async () => {
    const [offers, canSub] = await Promise.all([offersForMe(), canSeeSubcontracts()]);
    return { offers, canSub };
  });
  const [filter, setFilter] = useState<Filter>("all");
  if (loading || error || !data) return <Loading error={error} onRetry={reload} />;
  const list = data.offers.filter((o) => filter === "all" || o.kind === filter);

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <H1>{t("tab.work.worker.ofertas")}</H1>
      <T tone="mut">{t("work.offers.sub")}</T>
      {data.canSub && (
        <Row style={{ flexWrap: "wrap" }} gap={6}>
          {(["all", "employment", "subcontract"] as Filter[]).map((f) => (
            <Chip key={f} selected={filter === f} onPress={() => setFilter(f)}
              label={t(f === "all" ? "work.offers.all" : f === "employment" ? "work.offers.employment" : "work.offers.subcontract")} />
          ))}
        </Row>
      )}
      {list.length === 0 ? (
        <Empty icon="search" title={t("work.offers.none")} body={t("work.offers.noneBody")}>
          <Button variant="ghost" label={t("work.offers.editCv")} onPress={() => router.navigate("/trabalho/procuro/cv" as Href)} />
        </Empty>
      ) : list.map((o) => (
        <OfferCard key={o.id} o={o} onPress={() => router.push(`/trabalho/procuro/ofertas/${o.id}` as Href)} />
      ))}
    </Screen>
  );
}
