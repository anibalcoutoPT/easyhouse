import { useState } from "react";
import { daysUntil, formatRating } from "@easyhouse/shared";
import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { getBuilderDashboard, getMyBuilder } from "@/lib/data/build";
import { stageToInspect } from "@/lib/data/casa";
import { requestInspection } from "@/lib/actions/build";
import { StageTrack } from "@/components/build/bits";
import { Badge, Button, Empty, H1, Item, List, Loading, Note, Panel, Screen, Stats, T, useToast } from "@/components/ui";
import { useCatalog } from "@/lib/catalog";

// /construir/construtor/painel — V.casa_construtor_painel, com o bloco Casa Garantida ("Pedir vistoria").
export default function BuilderDashboard() {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const { data, loading, error, reload, refresh, refreshing } = useLoad(async () => {
    const builder = await getMyBuilder();
    return builder ? { builder, dash: await getBuilderDashboard(builder.id) } : null;
  });
  if (loading || error) return <Loading error={error} onRetry={reload} />;
  if (!data) return <Screen><Empty icon="user" title={t("build.noBuilder")} body={t("build.noBuilderBody")} /></Screen>;

  const { builder, dash: { documents, project, newRequests } } = data;
  const inspection = project?.stages.find((s) => s.status === "inspection");
  const toInspect = project ? stageToInspect(project.stages) : null;
  const hour = Number(new Date().toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Europe/Lisbon" }));
  const greeting = hour < 13 ? "build.dash.morning" : hour < 20 ? "build.dash.afternoon" : "build.dash.evening";

  const ask = async (stageId: string) => {
    setBusy(true);
    const res = await requestInspection(stageId);
    setBusy(false);
    if (!res.ok) return setErr(t(res.error));
    setErr("");
    toast(t("build.toast.inspectionRequested"));
    reload();
  };

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <H1>{t(greeting, { name: builder.trading_name })}</H1>
      <T tone="mut">{t(newRequests === 1 ? "build.dash.sub.one" : "build.dash.sub.other", { n: newRequests })}</T>
      <Stats items={[
        { value: String(newRequests), label: t("build.dash.newRequests") },
        { value: `${builder.response_rate_pct}%`, label: t("build.dash.responseRate") },
        { value: String(builder.profile_views), label: t("build.dash.views") },
        { value: builder.rating ? formatRating(builder.rating, locale) : "–", label: t("build.dash.rating") },
        { value: String(builder.reliability_score), label: t("build.reliabilityLabel") },
      ]} />

      <Panel title={t("build.dash.project")}>
        {project ? (
          <>
            <Note>{project.title} · {project.municipality}, {project.district}</Note>
            <StageTrack stages={project.stages} contractCents={project.contract_value_cents} />
            {toInspect && (
              <Button busy={busy} label={t("build.dash.requestInspection", { stage: cat.label("cg_stages", toInspect.name_key) })}
                onPress={() => ask(toInspect.id)} style={{ alignSelf: "flex-start" }} />
            )}
            {!toInspect && inspection && <Badge kind="warn" label={t("build.dash.inspectionRequested", { stage: cat.label("cg_stages", inspection.name_key) })} />}
            {err ? <T tone="bad">{err}</T> : null}
          </>
        ) : <Note>{t("build.dash.noProject")}</Note>}
      </Panel>

      <Panel title={t("build.dash.documents")}>
        <List>
          {documents.map((d, i) => {
            const days = d.valid_until ? daysUntil(d.valid_until) : null;
            const expiring = days !== null && days <= 30;
            const expired = days !== null && days < 0;
            return (
              <Item key={d.id} last={i === documents.length - 1}>
                <T weight="bold">{cat.label("document_types", d.type)}</T>
                <Note>
                  {d.type === "impic_licence" && d.classes ? `${t("build.dash.class", { n: d.classes })}, ` : ""}
                  {expired ? t("build.dash.expired") : expiring ? t("build.dash.expiresIn", { n: days! }) : t("build.dash.valid")}
                </Note>
                <Badge kind={expired ? "bad" : expiring ? "warn" : d.verification_status === "valid" ? "ver" : "warn"}
                  label={expired || expiring ? t("build.dash.renew") : t(`build.docVerification.${d.verification_status}`)} />
              </Item>
            );
          })}
        </List>
      </Panel>
    </Screen>
  );
}
