import { Redirect, useLocalSearchParams, type Href } from "expo-router";
import { useMe } from "@/lib/session";
import { useI18n } from "@/lib/i18n";
import { appTabs } from "@/lib/tabs";
import { SoonScreen } from "@/components/shell/AreaIndex";

/** Separador do papel ainda sem ecrã na app: "Em breve" (ou volta à área se o separador não existe). */
export default function Tab() {
  const { papel, separador } = useLocalSearchParams<{ papel: string; separador: string }>();
  const { t } = useI18n();
  const me = useMe();
  const def = appTabs(me.access!, "services").find((x) => x.href === `/servicos/${papel}/${separador}`);
  if (!def) return <Redirect href={"/servicos" as Href} />;
  return <SoonScreen title={t(def.labelKey)} />;
}
