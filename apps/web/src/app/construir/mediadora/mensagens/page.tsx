import Link from "next/link";
import { getLocale, getT } from "@/lib/i18n";
import { getCatalog } from "@/lib/catalog";
import { getMediatorPortfolio, listFamilyMessages } from "@/lib/build/casa";
import { dayMonth, hourMinute } from "@/lib/build/labels";
import { messageText } from "@/components/build/bits";
import { Chat } from "@/components/build/Chat";
import { EmptyState } from "@/components/ui/EmptyState";

// /construir/mediadora/mensagens — V.casa_mediador_caixa: caixa por família, objetivo de resposta < 2 h.
export default async function Page({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const [t, locale, families, { f }, cat] = await Promise.all([getT(), getLocale(), getMediatorPortfolio(), searchParams, getCatalog()]);
  if (!families.length) return <EmptyState icon="inbox" title={t("build.med.none")} />;
  const family = families.find((x) => x.id === f) ?? families.find((x) => x.unread > 0) ?? families[0]!;
  const messages = await listFamilyMessages(family.id);
  const unread = messages.filter((m) => m.author_role === "family" && !m.read_by_mediator_at).length;

  return (
    <>
      <h1>{t("build.inbox.title")}</h1>
      <p className="sub">{t("build.inbox.sub", { name: family.name })}</p>
      {families.length > 1 && (
        <nav className="chips" aria-label={t("build.inbox.families")}>
          {families.map((x) => (
            <Link key={x.id} className="chip" aria-pressed={x.id === family.id} href={`/construir/mediadora/mensagens?f=${x.id}`}>
              {x.name}{x.unread ? ` (${x.unread})` : ""}
            </Link>
          ))}
        </nav>
      )}
      <Chat
        key={family.id}
        familyId={family.id}
        unread={unread}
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
    </>
  );
}
