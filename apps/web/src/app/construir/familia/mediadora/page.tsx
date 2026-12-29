import { getLocale, getT } from "@/lib/i18n";
import { getCatalog } from "@/lib/catalog";
import { getMyFamily } from "@/lib/build/data";
import { listFamilyMessages } from "@/lib/build/casa";
import { dayMonth, hourMinute } from "@/lib/build/labels";
import { messageText } from "@/components/build/bits";
import { Chat } from "@/components/build/Chat";
import { EmptyState } from "@/components/ui/EmptyState";
import { CallButton } from "../inicio/HomeActions";

// /construir/familia/mediadora — V.casa_familia_mediadora: conversa em tempo real e Marcar chamada.
export default async function Page() {
  const [t, locale, family, cat] = await Promise.all([getT(), getLocale(), getMyFamily(), getCatalog()]);
  if (!family) return <EmptyState icon="home" title={t("build.noFamily")} body={t("build.noFamilyBody")} />;
  const messages = await listFamilyMessages(family.id);
  const name = family.mediator?.name.split(" ")[0] ?? "";
  const unread = messages.filter((m) => m.author_role !== "family" && !m.read_by_family_at).length;

  return (
    <>
      <h1>{t("build.chat.title", { name })}</h1>
      <p className="sub">{t("build.chat.sub")}</p>
      <Chat
        unread={unread}
        placeholder={t("build.chat.placeholder", { name })}
        lines={messages.map((m) => ({
          id: m.id,
          text: messageText(t, cat, m),
          mine: m.author_role === "family",
          who: m.author_role === "family" ? t("build.chat.you") : name,
          when: `${dayMonth(m.created_at, locale)} ${hourMinute(m.created_at, locale)}`,
        }))}
      >
        <CallButton mediatorFirst={name} />
      </Chat>
    </>
  );
}
