import { useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { useI18n } from "@/lib/i18n";
import { useCatalog } from "@/lib/catalog";
import { useLoad } from "@/lib/live";
import { getMediatorPortfolio, listFamilyMessages } from "@/lib/data/casa";
import { dayMonth, hourMinute } from "@/lib/data/build-labels";
import { messageText } from "@/components/build/bits";
import { Chat } from "@/components/build/FamilyActions";
import { Chip, Empty, H1, Loading, Row, Screen, T } from "@/components/ui";

// /construir/mediadora/mensagens — V.casa_mediador_caixa: caixa por família (tempo real), respostas rápidas,
// objetivo de resposta < 2 h.
export default function Inbox() {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const { f } = useLocalSearchParams<{ f?: string }>();
  const [picked, setPicked] = useState<string | null>(null);
  // Vindo de Famílias com ?f=, essa família ganha à escolha feita antes nas fichas
  // (ajustado durante o render quando f muda, sem efeito).
  const [prevF, setPrevF] = useState(f);
  if (f !== prevF) {
    setPrevF(f);
    setPicked(null);
  }
  const wanted = picked ?? (typeof f === "string" ? f : null);
  const { data, loading, error, reload, refresh, refreshing } = useLoad(async () => {
    const families = await getMediatorPortfolio();
    const family = families.find((x) => x.id === wanted) ?? families.find((x) => x.unread > 0) ?? families[0];
    return { families, family, messages: family ? await listFamilyMessages(family.id) : [] };
  }, [wanted]);
  if (loading || error || !data) return <Loading error={error} onRetry={reload} />;
  const { families, family, messages } = data;
  if (!family) return <Screen><Empty icon="inbox" title={t("build.med.none")} /></Screen>;
  const unread = messages.filter((m) => m.author_role === "family" && !m.read_by_mediator_at).length;

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <H1>{t("build.inbox.title")}</H1>
      <T tone="mut">{t("build.inbox.sub", { name: family.name })}</T>
      {families.length > 1 && (
        <Row gap={6}>
          {families.map((x) => (
            <Chip key={x.id} selected={x.id === family.id} onPress={() => setPicked(x.id)} label={`${x.name}${x.unread ? ` (${x.unread})` : ""}`} />
          ))}
        </Row>
      )}
      <Chat
        key={family.id}
        familyId={family.id}
        unread={unread}
        onChanged={reload}
        placeholder={t("build.inbox.placeholder")}
        quickReplies={[t("build.inbox.quick1"), t("build.inbox.quick2"), t("build.inbox.quick3")]}
        lines={messages.map((m) => ({
          id: m.id,
          text: messageText(t, cat, m),
          mine: m.author_role !== "family",
          who: m.author_role === "family" ? family.name : t("build.inbox.me"),
          when: `${dayMonth(m.created_at, locale)} ${hourMinute(m.created_at, locale)}`,
        }))}
      />
    </Screen>
  );
}
