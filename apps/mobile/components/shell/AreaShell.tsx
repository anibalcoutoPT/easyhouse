import { useState, type ReactNode } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { Redirect, Slot, usePathname, useRouter, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { AREA_SLUG, ROLE_SLUG, SUPPORT_LINE, canOpenArea, roleIn, type Area, type TabDef } from "@easyhouse/shared";
import { isFullLocale, isLocale, type Locale } from "@easyhouse/i18n";
import { useCatalog } from "@/lib/catalog";
import { AreaProvider, FONT, useColors, useThemeMode, type ThemeMode } from "@/lib/theme";
import { useI18n } from "@/lib/i18n";
import { useMe } from "@/lib/session";
import { signOut, usePush } from "@/lib/push";
import { LiveProvider, BUILD_LIVE_TABLES, SERVICES_LIVE_TABLES, WORK_LIVE_TABLES, useLive, useLoad } from "@/lib/live";
import { countsFor } from "@/lib/counts";
import { BAR_SLOTS, appTabs } from "@/lib/tabs";
import { useHasWorkerProfile } from "@/lib/data/work";
import { Icon } from "@/components/Icon";
import { Sheet } from "@/components/Sheet";
import { Bell } from "./Bell";
import { Button, Chip, Count, Loading, Note, Panel, Row, T } from "@/components/ui";

// Trabalho nunca tem cadeado: a entrada (/trabalho) é aberta a todos.
const AREAS: Area[] = ["build", "services", "work"];

/**
 * Layout das áreas na app (o #shell do protótipo adaptado a mobile, doc 08 §2):
 * topo com o seletor Construir | Serviços (cadeado onde não há acesso), PT/EN e o menu do utilizador;
 * barra inferior com os separadores do papel e contadores; tempo real das tabelas do papel.
 */
export function AreaShell({ area }: { area: Area }) {
  const me = useMe();
  if (me.loading || (me.session && !me.access)) return <Loading />;
  if (!me.session || !me.access) return <Redirect href="/" />;
  // Conta sem papel nenhum (em validação, recusada…): só vê o estado da conta.
  if (me.access.roles.length === 0 && !me.access.isSuperadmin) return <Redirect href="/estado" />;

  const role = roleIn(me.access, area);
  const live = role === "client" || role === "professional" ? SERVICES_LIVE_TABLES
    : role === "family" || role === "builder" || role === "mediator" || role === "inspector" || role === "site_worker" ? BUILD_LIVE_TABLES[role]
    : area === "work" && role ? WORK_LIVE_TABLES : [];

  return (
    <AreaProvider value={area}>
      <LiveProvider channel={role ? `${area}-${role}-${me.userId}` : null} tables={live}>
        <ShellFrame area={area} />
      </LiveProvider>
    </AreaProvider>
  );
}

function ShellFrame({ area }: { area: Area }) {
  const c = useColors();
  const { scheme } = useThemeMode();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const me = useMe();
  const access = me.access!;
  const realRole = roleIn(access, area);
  // Trabalho: empresa que também tem CV usa o lado de quem procura trabalho (o de quem contrata é só na web).
  const workerToo = useHasWorkerProfile(area === "work" && realRole === "business");
  const role = workerToo ? "worker" : realRole;
  const tabs = appTabs(access, area, role ?? undefined);
  if (workerToo === null) return <Loading />;

  // Só entra em /<area>/<papel>/… quem tem esse papel nesta área (o RLS volta a impor o mesmo nos dados).
  const roleSlug = pathname.split("/")[2];
  if (roleSlug && (!role || ROLE_SLUG[area][role] !== roleSlug)) return <Redirect href={`/${AREA_SLUG[area]}` as Href} />;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <TopBar area={area} />
      <View style={{ flex: 1 }}>
        <Slot />
      </View>
      {/* Equipa de obra: um só ecrã, sem barra de separadores. */}
      {tabs.length > 1 && <BottomBar area={area} tabs={tabs} bottomInset={insets.bottom} />}
      {tabs.length === 1 && <View style={{ height: insets.bottom }} />}
    </View>
  );
}

function TopBar({ area }: { area: Area }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t, locale, setLocale } = useI18n();
  const cat = useCatalog();
  // Línguas ativas na lista "Línguas da interface" que já têm textos (packages/i18n).
  // Fora da área do trabalhador só pt-PT e en (as outras línguas só têm os textos de quem procura trabalho).
  const me = useMe();
  // Na app, o Trabalho é só o lado de quem procura trabalho (a empresa com CV também o usa).
  const allLangs = area === "work";
  const langs = cat.keys("ui_languages").filter((k): k is Locale => isLocale(k) && (allLangs || isFullLocale(k) || k === locale));
  const [menu, setMenu] = useState(false);
  // A equipa de obra só tem Construir: sem seletor de áreas (menos coisas no ecrã).
  const crew = roleIn(me.access!, "build") === "site_worker";

  return (
    <View style={[s.top, { paddingTop: insets.top + 8, borderColor: c.line, backgroundColor: c.bg }]}>
      {crew ? <Text style={{ fontFamily: FONT.black, fontSize: 18, color: c.ink }}>{t("app.name")}</Text> : (
      <View style={[s.seg, { borderColor: c.line2 }]} accessibilityRole="tablist" accessibilityLabel={t("area.switch")}>
        {AREAS.map((a) => {
          const current = a === area;
          const locked = a !== "work" && !canOpenArea(me.access!, a);
          return (
            <Pressable
              key={a}
              onPress={() => !current && router.navigate(`/${AREA_SLUG[a]}` as Href)}
              accessibilityRole="tab"
              accessibilityState={{ selected: current }}
              accessibilityLabel={locked ? `${t(`area.${a}`)}, ${t("shell.locked")}` : t(`area.${a}`)}
              style={[s.segItem, current && { backgroundColor: c.acct }]}
            >
              {locked && <Icon name="lock" size={14} color={current ? c.acc2 : c.mut} />}
              <Text style={{ fontFamily: current ? FONT.bold : FONT.semibold, fontSize: 14, color: current ? c.acc2 : c.ink }}>{t(`area.${a}`)}</Text>
            </Pressable>
          );
        })}
      </View>
      )}
      <View style={{ flex: 1 }} />
      {!crew && me.userId && <Bell userId={me.userId} />}
      <Pressable
        onPress={() => setLocale(langs[(langs.indexOf(locale) + 1) % langs.length] ?? locale)}
        accessibilityRole="button"
        accessibilityLabel={t("mobile.language")}
        hitSlop={8}
        style={[s.iconBtn, { borderColor: c.line2 }]}
      >
        <Text style={{ fontFamily: FONT.bold, fontSize: 13, color: c.ink }}>{locale === "pt-BR" ? "BR" : locale.split("-")[0]!.toUpperCase()}</Text>
      </Pressable>
      <Pressable onPress={() => setMenu(true)} accessibilityRole="button" accessibilityLabel={t("mobile.account")} hitSlop={8}
        style={[s.avatar, { backgroundColor: c.acct }]}>
        <Text style={{ fontFamily: FONT.bold, fontSize: 13, color: c.acc2 }}>{initials(me.name || me.email)}</Text>
      </Pressable>
      <UserMenu open={menu} onClose={() => setMenu(false)} area={area} />
    </View>
  );
}

function UserMenu({ open, onClose, area }: { open: boolean; onClose: () => void; area: Area }) {
  const { t } = useI18n();
  const me = useMe();
  const { mode, setMode } = useThemeMode();
  const role = roleIn(me.access!, area);
  const subtitle = role ? t("shell.roleIn", { role: t(`role.${area}.${role}`), area: t(`area.${area}`) }) : t("shell.noAccessTo", { area: t(`area.${area}`) });
  const modes: ThemeMode[] = ["system", "light", "dark"];

  return (
    <Sheet open={open} onClose={onClose} title={me.name || me.email}>
      <T tone="mut">{t("shell.signedAs", { name: me.name || me.email })} {me.email}</T>
      <Note>{subtitle}</Note>
      <Panel title={t("mobile.theme.title")}>
        <Row>{modes.map((m) => <Chip key={m} label={t(`mobile.theme.${m}`)} selected={mode === m} onPress={() => setMode(m)} />)}</Row>
      </Panel>
      <PushPanel />
      <Panel title={t("help.title")} tint>
        <T>{t("help.body", { from: SUPPORT_LINE.fromHour, to: SUPPORT_LINE.toHour })}</T>
        <Pressable onPress={() => Linking.openURL(`tel:${SUPPORT_LINE.phone.replace(/\s/g, "")}`)} accessibilityRole="link">
          <T weight="bold" size={24}>{SUPPORT_LINE.phone}</T>
        </Pressable>
        <Note>{t("help.line")}</Note>
      </Panel>
      <Button label={t("nav.logout")} icon="out" variant="ghost" onPress={() => { onClose(); void signOut(); }} />
    </Sheet>
  );
}

/** Estado das notificações neste telemóvel (Expo Go Android e emuladores não as recebem). */
function PushPanel() {
  const { t } = useI18n();
  const { status, retry } = usePush();
  if (status === "off") return null;
  return (
    <Panel title={t("mobile.push.title")}>
      <T>{t(`mobile.push.${status}`)}</T>
      {status === "denied" && <Button small variant="ghost" label={t("mobile.push.openSettings")} onPress={() => Linking.openSettings()} style={{ alignSelf: "flex-start" }} />}
      {status === "error" && <Button small variant="ghost" label={t("mobile.retry")} onPress={retry} style={{ alignSelf: "flex-start" }} />}
    </Panel>
  );
}

function BottomBar({ area, tabs, bottomInset }: { area: Area; tabs: TabDef[]; bottomInset: number }) {
  const c = useColors();
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const me = useMe();
  const { version } = useLive();
  const role = roleIn(me.access!, area);
  const { data: counts } = useLoad(() => countsFor(area, role), [area, role, pathname, version]);
  const [more, setMore] = useState(false);

  const overflow = tabs.length > BAR_SLOTS;
  const shown = overflow ? tabs.slice(0, BAR_SLOTS - 1) : tabs;
  const rest = overflow ? tabs.slice(BAR_SLOTS - 1) : [];
  const n = (id: string) => counts?.[id] ?? 0;
  const go = (href: string) => router.navigate(href as Href);
  const active = (tab: TabDef) => pathname === tab.href || pathname.startsWith(`${tab.href}/`);
  const restActive = rest.some(active);

  return (
    <View style={[s.bar, { paddingBottom: Math.max(bottomInset, 6), borderColor: c.line, backgroundColor: c.bg }]} accessibilityRole="tablist" accessibilityLabel={t("shell.nav")}>
      {shown.map((tab) => (
        <BarItem key={tab.id} label={t(tab.labelKey)} icon={tab.icon} count={n(tab.id)} active={active(tab)} onPress={() => go(tab.href)} />
      ))}
      {overflow && (
        <BarItem label={t("mobile.more")} icon="more" count={rest.reduce((a, x) => a + n(x.id), 0)} active={restActive} onPress={() => setMore(true)} />
      )}
      <Sheet open={more} onClose={() => setMore(false)} title={t("mobile.more")}>
        {rest.map((tab) => (
          <Pressable key={tab.id} onPress={() => { setMore(false); go(tab.href); }} accessibilityRole="button"
            style={[s.moreItem, { borderColor: c.line, backgroundColor: active(tab) ? c.acct : c.bg }]}>
            <Icon name={tab.icon} color={active(tab) ? c.acc2 : c.ink} />
            <T weight="semibold" style={{ flex: 1 }}>{t(tab.labelKey)}</T>
            <Count n={n(tab.id)} />
          </Pressable>
        ))}
      </Sheet>
    </View>
  );
}

function BarItem({ label, icon, count, active, onPress }: { label: string; icon: TabDef["icon"] | "more"; count: number; active: boolean; onPress: () => void }) {
  const c = useColors();
  const color = active ? c.acc2 : c.mut;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={count ? `${label}, ${count}` : label}
      style={s.barItem}
    >
      <View>
        <Icon name={icon} size={22} color={color} strokeWidth={active ? 2 : 1.7} />
        {count > 0 && <View style={s.badge}><Count n={count} /></View>}
      </View>
      <Text numberOfLines={1} style={{ fontFamily: active ? FONT.bold : FONT.medium, fontSize: 11, color }}>{label}</Text>
    </Pressable>
  );
}

function initials(name: string): string {
  const parts = name.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

/** Envolve um ecrã que fica fora das áreas (estado da conta, backoffice) com a moldura simples. */
export function PlainFrame({ children }: { children: ReactNode }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { scheme } = useThemeMode();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingBottom: 8, borderBottomWidth: 1 },
  seg: { flexDirection: "row", borderWidth: 1, borderRadius: 8, padding: 2 },
  segItem: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 7, paddingHorizontal: 10, borderRadius: 6, minHeight: 36 },
  iconBtn: { minWidth: 38, height: 36, borderWidth: 1, borderRadius: 8, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  bar: { flexDirection: "row", borderTopWidth: 1, paddingTop: 6 },
  barItem: { flex: 1, alignItems: "center", gap: 2, paddingVertical: 4, minHeight: 48 },
  badge: { position: "absolute", top: -6, right: -12 },
  moreItem: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderRadius: 10, padding: 14 },
});
