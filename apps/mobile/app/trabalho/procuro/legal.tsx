import { Linking } from "react-native";
import { useRouter, type Href } from "expo-router";
import { OFFICIAL_LINKS } from "@easyhouse/shared";
import { useI18n } from "@/lib/i18n";
import { Button, H1, Item, List, Note, Panel, Screen, T } from "@/components/ui";

// /trabalho/procuro/legal — "Trabalhar legalmente em Portugal": passos, sites oficiais, sinais de alerta. Nada é guardado.
const LINKS = [
  { key: "finances", url: OFFICIAL_LINKS.finances },
  { key: "socialSecurity", url: OFFICIAL_LINKS.socialSecurity },
  { key: "sns24", url: OFFICIAL_LINKS.sns24 },
  { key: "govPt", url: OFFICIAL_LINKS.govPt },
  { key: "aima", url: OFFICIAL_LINKS.aima },
  { key: "impic", url: OFFICIAL_LINKS.impicSearch },
] as const;

export default function Legal() {
  const { t } = useI18n();
  const router = useRouter();
  return (
    <Screen>
      <H1>{t("tab.work.worker.legal")}</H1>
      <T tone="mut">{t("work.legal.sub")}</T>
      <Panel title={t("work.legal.steps")}>
        {(["nif", "ss", "sns", "residence"] as const).map((k, i) => <T key={k}>{i + 1}. {t(`work.legal.step.${k}`)}</T>)}
      </Panel>
      <Panel title={t("work.legal.links")}>
        <List>
          {LINKS.map((l, i) => (
            <Item key={l.key} last={i === LINKS.length - 1} onPress={() => Linking.openURL(l.url)}>
              <T weight="bold">{t(`work.legal.link.${l.key}`)}</T>
              <Note>{t(`work.legal.link.${l.key}.what`)}</Note>
            </Item>
          ))}
        </List>
      </Panel>
      <Panel title={t("work.legal.alerts")} tint>
        {(["money", "passport", "noContract", "pay"] as const).map((k) => <T key={k}>• {t(`work.legal.alert.${k}`)}</T>)}
        <T>{t("work.legal.alertsAction")}</T>
        <Button variant="ghost" small label={t("tab.work.worker.candidaturas")} onPress={() => router.navigate("/trabalho/procuro/candidaturas" as Href)} style={{ alignSelf: "flex-start" }} />
      </Panel>
      <Note>{t("work.legal.nothingSaved")}</Note>
    </Screen>
  );
}
