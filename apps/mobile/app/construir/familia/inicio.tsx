import { View } from "react-native";
import { useRouter } from "expo-router";
import { JOURNEY_PHASES, projectMoney } from "@easyhouse/shared";
import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { useColors } from "@/lib/theme";
import { getFamilyHome, getMyFamily } from "@/lib/data/build";
import { dayMonth, eur, hourMinute } from "@/lib/data/build-labels";
import { HouseSvg, stagesDone } from "@/components/drawings/HouseSvg";
import { Journey } from "@/components/build/bits";
import { CallButton, TaskList } from "@/components/build/FamilyActions";
import { Avatar } from "@/components/services/bits";
import { Button, Empty, H1, H2, KV, Loading, Note, Panel, Row, Screen, T } from "@/components/ui";
import { useCatalog } from "@/lib/catalog";

// /construir/familia/inicio — V.casa_familia_inicio: casa com % construída, mediadora (escrever, marcar
// chamada), o percurso em 6 fases, próximos passos, agenda e dinheiro da obra.
export default function FamilyHome() {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const c = useColors();
  const router = useRouter();
  const { data, loading, error, reload, refresh, refreshing } = useLoad(async () => {
    const family = await getMyFamily();
    return family ? { family, home: await getFamilyHome(family.id) } : null;
  });
  if (loading || error) return <Loading error={error} onRetry={reload} />;
  if (!data) return <Screen><Empty icon="home" title={t("build.noFamily")} body={t("build.noFamilyBody")} /></Screen>;

  const { family, home: { tasks, appointments, project, unreadMessages } } = data;
  const mediatorName = family.mediator?.name ?? "";
  const mediatorFirst = mediatorName.split(" ")[0] ?? "";
  const done = project ? stagesDone(project.stages.map((s) => s.status)) : 0;
  const current = project?.stages.find((s) => s.status !== "paid");
  const money = project ? projectMoney(project.contract_value_cents, project.stages) : null;
  const place = `${family.municipality}, ${family.district}`;

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <Note tone="acc">{t("build.home.kicker", { place })}</Note>
      <H1>{project
        ? current
          ? t("build.home.title", { done, next: cat.label("cg_stages", current.name_key).toLocaleLowerCase(locale === "en" ? "en-GB" : "pt-PT") })
          : t("build.home.titleKeys", { done })
        : t("build.home.titleNoProject", { phase: t(`build.phase.${JOURNEY_PHASES[family.stage] ?? "meet"}`) })}</H1>
      {project && <T tone="mut">{t("build.home.sub", { house: project.title, builder: project.builder?.trading_name ?? "" })}</T>}
      <View style={{ backgroundColor: c.pan, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: c.line }}>
        <HouseSvg done={done} label={t("house.aria", { done })} />
        {project && (
          <Row style={{ justifyContent: "center" }}>
            <T weight="bold" size={28}>{Math.round((done / 7) * 100)}%</T>
            <T tone="mut">{t("house.built")}</T>
          </Row>
        )}
      </View>

      {family.mediator && (
        <Panel>
          <Row style={{ flexWrap: "nowrap" }} gap={12}>
            <Avatar name={mediatorName} />
            <View style={{ flex: 1 }}>
              <T weight="bold">{mediatorName}</T>
              <Note>{t("build.home.mediatorMeta")}</Note>
            </View>
          </Row>
          <Row>
            <Button icon="chat" onPress={() => router.navigate("/construir/familia/mediadora")}
              label={unreadMessages ? t("build.home.writeUnread", { name: mediatorFirst, n: unreadMessages }) : t("build.home.write", { name: mediatorFirst })} />
            <CallButton mediatorFirst={mediatorFirst} onDone={reload} />
          </Row>
        </Panel>
      )}

      <H2>{t("build.home.journey")}</H2>
      <Journey stage={family.stage} />

      <Panel title={t("build.home.nextSteps")}>
        <TaskList mediatorFirst={mediatorFirst} onChanged={reload}
          tasks={tasks.map((x) => ({ ...x, due: x.due_date ? dayMonth(`${x.due_date}T12:00:00Z`, locale) : "" }))} />
      </Panel>

      <Panel title={t("build.home.appointments")}>
        {appointments.length ? appointments.map((a) => (
          <Row key={a.id} style={{ flexWrap: "nowrap", alignItems: "flex-start" }} gap={12}>
            <View style={{ width: 56 }}>
              <T weight="bold">{dayMonth(a.starts_at, locale)}</T>
              <Note>{hourMinute(a.starts_at, locale)}</Note>
            </View>
            <T style={{ flex: 1 }}>{a.subject}</T>
          </Row>
        )) : <Note>{t("build.home.noAppointments")}</Note>}
      </Panel>

      {money && (
        <Panel tint title={t("build.home.money")}>
          <KV items={[
            { label: t("build.money.paid"), value: eur(money.paidCents, locale) },
            { label: t("build.money.held"), value: eur(money.heldCents, locale) },
            { label: t("build.money.missing"), value: eur(money.missingCents, locale) },
          ]} />
          <Button variant="ghost" label={t("build.home.seeWorks")} onPress={() => router.navigate("/construir/familia/obra")} style={{ alignSelf: "flex-start" }} />
        </Panel>
      )}
    </Screen>
  );
}
