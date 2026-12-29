import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { getMediatorAgenda } from "@/lib/data/casa";
import { dayMonth, hourMinute } from "@/lib/data/build-labels";
import { Badge, H1, Item, List, Loading, Note, Screen, T } from "@/components/ui";
import { useCatalog } from "@/lib/catalog";

// /construir/mediadora/agenda — V.casa_mediador_agenda: chamadas, visitas e vistorias.
export default function MediatorAgenda() {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const { data, loading, error, reload, refresh, refreshing } = useLoad(getMediatorAgenda);
  if (loading || error || !data) return <Loading error={error} onRetry={reload} />;
  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <H1>{t("build.agenda.title")}</H1>
      <T tone="mut">{t("build.agenda.sub")}</T>
      {data.length ? (
        <List>
          {data.map((a, i) => (
            <Item key={`${a.kind}-${a.id}`} last={i === data.length - 1}>
              <T><T weight="bold">{dayMonth(a.at, locale)}, {hourMinute(a.at, locale)}</T> · {a.family}</T>
              <Note>{a.kind === "inspection" ? t("build.agenda.inspection", { n: a.stageOrd ?? "", stage: cat.label("cg_stages", a.stageKey) }) : a.subject}</Note>
              {a.kind === "inspection" && <Badge kind="warn" label={t("build.agenda.inspectionBadge")} />}
            </Item>
          ))}
        </List>
      ) : <Note>{t("build.agenda.empty")}</Note>}
    </Screen>
  );
}
