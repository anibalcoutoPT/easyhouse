import { AREA_SLUG, roleIn, type Area, type TabDef } from "@easyhouse/shared";
import { getAccess, isAwaitingValidation } from "@/lib/access";
import { getLocale, getT } from "@/lib/i18n";
import { IS_DEMO } from "@/lib/env";
import { Tabs } from "@/components/ui/Tabs";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Rail } from "./Rail";
import { UserMenu } from "./UserMenu";
import { HelpButton } from "./HelpButton";
import { NotificationsBell } from "./NotificationsBell";

// Trabalho aparece sempre sem cadeado: a entrada (/trabalho) é aberta a todos.
const AREAS: Area[] = ["build", "services", "work"];

/**
 * Layout autenticado igual ao protótipo (#shell): barra lateral com os separadores do papel,
 * topo com o seletor Construir | Serviços (cadeado onde não há acesso), idioma, utilizador e
 * o botão da linha de apoio. A cor da área vem de [data-area].
 */
export async function AppShell({ area, tabs = [], counts = {}, children }: {
  area: Area;
  tabs?: TabDef[];
  /** Contadores por id do separador (badges). */
  counts?: Record<string, number>;
  children: React.ReactNode;
}) {
  const me = await getAccess();
  if (!me) return null; // o middleware e os layouts já mandaram para /login
  const [t, locale, pending] = await Promise.all([getT(), getLocale(), isAwaitingValidation(me)]);

  const role = roleIn(me.access, area);
  const subtitle = pending
    ? t("shell.pending")
    : role
      ? t("shell.roleIn", { role: t(`role.${area}.${role}`), area: t(`area.${area}`) })
      : t("shell.noAccessTo", { area: t(`area.${area}`) });

  const areaItems = AREAS.map((a) => {
    const locked = a !== "work" && !me.access.isSuperadmin && !roleIn(me.access, a);
    return {
      href: `/${AREA_SLUG[a]}`,
      label: t(`area.${a}`),
      current: a === area,
      ...(locked ? { icon: "lock" as const, iconLabel: t("shell.locked") } : {}),
    };
  });

  return (
    <div className="shell" data-area={area}>
      <Rail
        brandHref={`/${AREA_SLUG[area]}`}
        brandLabel={t("app.name")}
        navLabel={t("shell.nav")}
        tabs={tabs.map((tab) => ({ href: tab.href, label: t(tab.labelKey), icon: tab.icon, count: counts[tab.id] }))}
      />
      <div className="col">
        <header className="topbar">
          <Tabs label={t("area.switch")} items={areaItems} />
          <LanguageSwitcher current={locale} all={area === "work" && tabs.some((x) => x.href.startsWith("/trabalho/procuro"))} />
          {me.userId && <NotificationsBell userId={me.userId} />}
          <UserMenu name={me.name} email={me.email} subtitle={subtitle} demo={IS_DEMO} />
        </header>
        <main className="main" id="main">
          {children}
        </main>
      </div>
      <HelpButton />
    </div>
  );
}
