import { View } from "react-native";
import { useRouter } from "expo-router";
import { projectMoney } from "@easyhouse/shared";
import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { useColors } from "@/lib/theme";
import { getMyFamily } from "@/lib/data/build";
import { getFamilyProject } from "@/lib/data/casa";
import { partyWorks } from "@/lib/data/site";
import { PartyWorkPanels } from "@/components/site/PartyWork";
import { eur, fdate } from "@/lib/data/build-labels";
import { HouseSvg, stagesDone } from "@/components/drawings/HouseSvg";
import { StageTrack } from "@/components/build/bits";
import { SosButton } from "@/components/build/FamilyActions";
import { Badge, Button, Empty, H1, Loading, Note, Panel, Row, Screen, Stats, T } from "@/components/ui";
import { useCatalog } from "@/lib/catalog";

// /construir/familia/obra — V.casa_familia_obra: casa grande, as 7 etapas, dinheiro da obra (caução simulada),
// relatórios da fiscal, SOS Obra e Falar com a mediadora.
export default function Works() {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const c = useColors();
  const router = useRouter();
  const { data, loading, error, reload, refresh, refreshing } = useLoad(async () => {
    const family = await getMyFamily();
    if (!family) return null;
    const [project, works] = await Promise.all([getFamilyProject(family.id), partyWorks()]);
    return { family, project, works };
  });
  if (loading || error) return <Loading error={error} onRetry={reload} />;
  if (!data) return <Screen><Empty icon="home" title={t("build.noFamily")} body={t("build.noFamilyBody")} /></Screen>;
  if (!data.project) return <Screen><Empty icon="build" title={t("build.works.none")} body={t("build.works.noneBody")} /></Screen>;

  const { project, reports } = data.project;
  const work = data.works.find((w) => w.project_id === project.id);
  const paid = project.stages.filter((s) => s.status === "paid").length;
  const done = stagesDone(project.stages.map((s) => s.status));
  const money = projectMoney(project.contract_value_cents, project.stages);
  const mediator = data.family.mediator?.name ?? "";
  const mediatorFirst = mediator.split(" ")[0] ?? "";

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <H1>{t("build.works.title", { done: paid })}</H1>
      <T tone="mut">{t("build.works.sub", { house: project.title, place: `${project.municipality}, ${project.district}`, builder: project.builder?.trading_name ?? "", mediator })}</T>
      <View style={{ backgroundColor: c.pan, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: c.line }}>
        <HouseSvg done={done} label={t("house.aria", { done })} />
      </View>
      <StageTrack stages={project.stages} contractCents={project.contract_value_cents} />
      <Note>{t("build.works.note")}</Note>
      <Stats items={[
        { value: eur(project.contract_value_cents, locale), label: t("build.works.contract") },
        { value: eur(money.paidCents, locale), label: t("build.works.paid") },
        { value: eur(money.heldCents, locale), label: t("build.works.held") },
        { value: eur(money.missingCents, locale), label: t("build.works.missing") },
      ]} />
      <Panel title={t("build.works.reports")}>
        {reports.length ? reports.map((r) => (
          <View key={r.id} style={{ gap: 2, marginBottom: 8 }}>
            <Row gap={6}>
              <T weight="bold">{cat.label("cg_stages", r.stage_key)}</T>
              <Note>{fdate(r.decided_at)} · {r.inspector_name}</Note>
              {r.status === "corrections" && <Badge kind="bad" label={t("build.reports.corrections")} />}
            </Row>
            {r.assessment ? <Note>{r.assessment}</Note> : null}
          </View>
        )) : <Note>{t("build.works.noReports")}</Note>}
      </Panel>
      <Panel title={t("build.works.problem")}>
        <T>{t("build.works.guarantee", { name: mediatorFirst })}</T>
        <Row>
          <SosButton mediatorFirst={mediatorFirst} onDone={reload} />
          <Button variant="ghost" label={t("build.works.talk", { name: mediatorFirst })} onPress={() => router.navigate("/construir/familia/mediadora")} />
        </Row>
        <Note>{t("build.works.sla")}</Note>
      </Panel>
      {work && <PartyWorkPanels w={work} canDecide onChanged={reload} />}
    </Screen>
  );
}
