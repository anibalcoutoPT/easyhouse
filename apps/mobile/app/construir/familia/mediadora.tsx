import { useI18n } from "@/lib/i18n";
import { useCatalog } from "@/lib/catalog";
import { useLoad } from "@/lib/live";
import { getMyFamily } from "@/lib/data/build";
import { listFamilyMessages } from "@/lib/data/casa";
import { dayMonth, hourMinute } from "@/lib/data/build-labels";
import { messageText } from "@/components/build/bits";
import { CallButton, Chat } from "@/components/build/FamilyActions";
import { Empty, H1, Loading, Screen, T } from "@/components/ui";

// /construir/familia/mediadora — V.casa_familia_mediadora: conversa em tempo real (Supabase Realtime) e Marcar chamada.
export default function MediatorChat() {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const { data, loading, error, reload, refresh, refreshing } = useLoad(async () => {
    const family = await getMyFamily();
    return family ? { family, messages: await listFamilyMessages(family.id) } : null;
  });
  if (loading || error) return <Loading error={error} onRetry={reload} />;
  if (!data) return <Screen><Empty icon="home" title={t("build.noFamily")} body={t("build.noFamilyBody")} /></Screen>;

  const name = data.family.mediator?.name.split(" ")[0] ?? "";
  const unread = data.messages.filter((m) => m.author_role !== "family" && !m.read_by_family_at).length;

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <H1>{t("build.chat.title", { name })}</H1>
      <T tone="mut">{t("build.chat.sub")}</T>
      <Chat
        unread={unread}
        onChanged={reload}
        placeholder={t("build.chat.placeholder", { name })}
        lines={data.messages.map((m) => ({
          id: m.id,
          text: messageText(t, cat, m),
          mine: m.author_role === "family",
          who: m.author_role === "family" ? t("build.chat.you") : name,
          when: `${dayMonth(m.created_at, locale)} ${hourMinute(m.created_at, locale)}`,
        }))}
      >
        <CallButton mediatorFirst={name} onDone={reload} />
      </Chat>
    </Screen>
  );
}
