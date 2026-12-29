import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { listInspectorReports } from "@/lib/data/casa";
import { fdate } from "@/lib/data/build-labels";
import { Badge, H1, Item, List, Loading, Note, Screen, T } from "@/components/ui";
import { useCatalog } from "@/lib/catalog";

// /construir/fiscal/relatorios — V.casa_fiscal_historico: relatórios emitidos.
export default function Reports() {
  const { t } = useI18n();
  const cat = useCatalog();
  const { data, loading, error, reload, refresh, refreshing } = useLoad(listInspectorReports);
  if (loading || error || !data) return <Loading error={error} onRetry={reload} />;
  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <H1>{t("build.reports.title")}</H1>
      {data.length ? (
        <List>
          {data.map((r, i) => (
            <Item key={r.id} last={i === data.length - 1}>
              <T><T weight="bold">{cat.label("cg_stages", r.stage_key)}</T> · {fdate(r.decided_at)} · {r.inspector_name}</T>
              {r.assessment ? <Note>{r.assessment}</Note> : null}
              <Badge kind={r.status === "approved" ? "eco" : "bad"} label={t(r.status === "approved" ? "build.reports.approved" : "build.reports.corrections")} />
            </Item>
          ))}
        </List>
      ) : <Note>{t("build.reports.none")}</Note>}
    </Screen>
  );
}
