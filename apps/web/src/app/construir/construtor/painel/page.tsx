import { daysUntil, formatRating } from "@easyhouse/shared";
import { getLocale, getT } from "@/lib/i18n";
import { getBuilderDashboard, getMyBuilder } from "@/lib/build/data";
import { StageTrack } from "@/components/build/bits";
import { EmptyState } from "@/components/ui/EmptyState";
import { stageToInspect } from "@/lib/build/casa";
import { RequestInspectionButton } from "./RequestInspection";
import { getCatalog } from "@/lib/catalog";

// /construir/construtor/painel — V.casa_construtor_painel, com o bloco Casa Garantida ("Pedir vistoria").
export default async function Page() {
  const [t, locale, builder] = await Promise.all([getT(), getLocale(), getMyBuilder()]);
  const cat = await getCatalog();
  if (!builder) return <EmptyState icon="user" title={t("build.noBuilder")} body={t("build.noBuilderBody")} />;
  const { documents, project, newRequests } = await getBuilderDashboard(builder.id);
  const inspection = project?.stages.find((s) => s.status === "inspection");
  const toInspect = project ? stageToInspect(project.stages) : null;
  const hour = Number(new Date().toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Europe/Lisbon" }));
  const greeting = hour < 13 ? "build.dash.morning" : hour < 20 ? "build.dash.afternoon" : "build.dash.evening";

  return (
    <>
      <h1>{t(greeting, { name: builder.trading_name })}</h1>
      <p className="sub">{t(newRequests === 1 ? "build.dash.sub.one" : "build.dash.sub.other", { n: newRequests })}</p>
      <div className="stats">
        <div className="stat"><b data-testid="dash-new">{newRequests}</b><span>{t("build.dash.newRequests")}</span></div>
        <div className="stat"><b>{builder.response_rate_pct}%</b><span>{t("build.dash.responseRate")}</span></div>
        <div className="stat"><b>{builder.profile_views}</b><span>{t("build.dash.views")}</span></div>
        <div className="stat"><b>{builder.rating ? formatRating(builder.rating, locale) : "–"}</b><span>{t("build.dash.rating")}</span></div>
        <div className="stat"><b>{builder.reliability_score}</b><span>{t("build.reliabilityLabel")}</span></div>
      </div>
      {/* As 7 etapas precisam da largura toda (em meia coluna ficavam cortadas). */}
      <div className="panel">
          <h2>{t("build.dash.project")}</h2>
          {project ? (
            <>
              <p className="meta">{project.title} · {project.municipality}, {project.district}</p>
              <StageTrack stages={project.stages} contractCents={project.contract_value_cents} t={t} cat={cat} locale={locale} />
              {toInspect && <RequestInspectionButton stageId={toInspect.id} stageName={cat.label("cg_stages", toInspect.name_key)} />}
              {!toInspect && inspection && (
                <p className="bd warn" style={{ display: "inline-block" }}>
                  {t("build.dash.inspectionRequested", { stage: cat.label("cg_stages", inspection.name_key) })}
                </p>
              )}
            </>
          ) : <p className="meta">{t("build.dash.noProject")}</p>}
      </div>
      <div className="two" style={{ marginTop: 16 }}>
        <div className="panel">
          <h2>{t("build.dash.documents")}</h2>
          <div className="list">
            {documents.map((d) => {
              const days = d.valid_until ? daysUntil(d.valid_until) : null;
              const expiring = days !== null && days <= 30;
              const expired = days !== null && days < 0;
              return (
                <div className="item" key={d.id}>
                  <div className="tx">
                    <b>{cat.label("document_types", d.type)}</b>
                    <div className="meta">
                      {d.type === "impic_licence" && d.classes ? `${t("build.dash.class", { n: d.classes })}, ` : ""}
                      {expired ? t("build.dash.expired") : expiring ? t("build.dash.expiresIn", { n: days! }) : t("build.dash.valid")}
                    </div>
                  </div>
                  <span className={`bd ${expired ? "bad" : expiring ? "warn" : d.verification_status === "valid" ? "ver" : "warn"}`}>
                    {expired || expiring ? t("build.dash.renew") : t(`build.docVerification.${d.verification_status}`)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}
