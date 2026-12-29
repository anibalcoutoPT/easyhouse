import { Redirect, useLocalSearchParams, useRouter, type Href } from "expo-router";
import { roleIn } from "@easyhouse/shared";
import { AreaProvider } from "@/lib/theme";
import { useI18n } from "@/lib/i18n";
import { useMe } from "@/lib/session";
import { useHasWorkerProfile } from "@/lib/data/work";
import { PlainFrame } from "@/components/shell/AreaShell";
import { Button, H1, Loading, Note, Panel, Screen, T } from "@/components/ui";

// /trabalho — entrada aberta a todos (como na web): quem já procura trabalho vai para as ofertas; os outros veem
// "Procuro trabalho" (percurso em 5 passos) e "Quero contratar" (o registo de empresas é na web).
export default function WorkHome() {
  const { t } = useI18n();
  const me = useMe();
  const router = useRouter();
  const { apagado } = useLocalSearchParams<{ apagado?: string }>();
  const role = me.access ? roleIn(me.access, "work") : null;
  const workerToo = useHasWorkerProfile(role === "business");
  if (me.loading || workerToo === null) return <Loading />;
  if (role === "worker" || role === "self_employed" || workerToo) return <Redirect href={"/trabalho/procuro/ofertas" as Href} />;
  return (
    <AreaProvider value="work">
      <PlainFrame>
        <Screen>
          <H1>{t("work.home.title")}</H1>
          <T tone="mut">{t("work.home.sub")}</T>
          {apagado ? <Note>{t("work.cv.deleted")}</Note> : null}
          <Panel title={t("work.home.seek.title")} tint>
            <T>{t("work.home.seek.body")}</T>
            <Button label={t("work.home.seek.cta")} onPress={() => router.push("/trabalho/comecar" as Href)} />
          </Panel>
          <Panel title={t("work.home.hire.title")}>
            <T>{t("work.home.hire.body")}</T>
          </Panel>
          {!me.session && <Button variant="ghost" label={t("work.home.login")} onPress={() => router.replace("/" as Href)} />}
        </Screen>
      </PlainFrame>
    </AreaProvider>
  );
}
