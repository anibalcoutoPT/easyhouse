import { Redirect, type Href } from "expo-router";
import type { Area } from "@easyhouse/shared";
import { useMe } from "@/lib/session";
import { appTabs } from "@/lib/tabs";
import { Empty, Screen } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { NoAccess } from "./NoAccess";

/** /construir e /servicos: primeiro separador do papel, ou o ecrã "sem acesso" com o cadeado. */
export function AreaIndex({ area }: { area: Area }) {
  const me = useMe();
  const { t } = useI18n();
  const access = me.access!;
  const first = appTabs(access, area)[0];
  if (first) return <Redirect href={first.href as Href} />;
  // Administração desta área (ou Direção) sem papel de uso: o backoffice é só na web.
  if (access.isSuperadmin || access.roles.some((r) => r.area === area && r.role === "admin")) {
    return <Screen><Empty icon="shield" title={t("mobile.backoffice.title")} body={t("mobile.backoffice.body")} /></Screen>;
  }
  return <NoAccess area={area} />;
}

/** Separador que ainda não existe na app (ex.: Assistente IA, Etapa 8). */
export function SoonScreen({ title }: { title: string }) {
  const { t } = useI18n();
  return <Screen><Empty icon="spark" title={title} body={`${t("common.soon.title")}. ${t("common.soon.body")}`} /></Screen>;
}
