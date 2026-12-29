import Link from "next/link";
import { projectMoney } from "@easyhouse/shared";
import { getLocale, getT } from "@/lib/i18n";
import { getMyFamily } from "@/lib/build/data";
import { getFamilyProject } from "@/lib/build/casa";
import { eur, fdate } from "@/lib/build/labels";
import { HouseSvg, stagesDone } from "@/components/drawings/HouseSvg";
import { StageTrack } from "@/components/build/bits";
import { SosButton } from "@/components/build/SosButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { getPartyWorks } from "@/lib/site/data";
import { PartyWorkPanel } from "@/components/site/PartyWork";
import { getCatalog } from "@/lib/catalog";

// /construir/familia/obra — V.casa_familia_obra
export default async function Page() {
  const [t, locale, family] = await Promise.all([getT(), getLocale(), getMyFamily()]);
  const cat = await getCatalog();
  if (!family) return <EmptyState icon="home" title={t("build.noFamily")} body={t("build.noFamilyBody")} />;
  const data = await getFamilyProject(family.id);
  if (!data) return <EmptyState icon="build" title={t("build.works.none")} body={t("build.works.noneBody")} />;
  const { project, reports } = data;
  const work = (await getPartyWorks()).find((w) => w.project_id === project.id);
  const paid = project.stages.filter((s) => s.status === "paid").length;
  const done = stagesDone(project.stages.map((s) => s.status));
  const money = projectMoney(project.contract_value_cents, project.stages);
  const mediator = family.mediator?.name ?? "";
  const mediatorFirst = mediator.split(" ")[0] ?? "";

  return (
    <>
      <h1 data-testid="works-title">{t("build.works.title", { done: paid })}</h1>
      <p className="sub">
        {t("build.works.sub", { house: project.title, place: `${project.municipality}, ${project.district}`, builder: project.builder?.trading_name ?? "", mediator })}
      </p>
      <div className="obraPic" data-testid="works-house" data-done={done}>
        <HouseSvg done={done} label={t("house.aria", { done })} />
      </div>
      <StageTrack stages={project.stages} contractCents={project.contract_value_cents} t={t} cat={cat} locale={locale} />
      <p className="note">{t("build.works.note")}</p>
      <div className="money" style={{ margin: "16px 0" }}>
        <div className="stat"><b>{eur(project.contract_value_cents, locale)}</b><span>{t("build.works.contract")}</span></div>
        <div className="stat"><b data-testid="works-paid">{eur(money.paidCents, locale)}</b><span>{t("build.works.paid")}</span></div>
        <div className="stat"><b>{eur(money.heldCents, locale)}</b><span>{t("build.works.held")}</span></div>
        <div className="stat"><b>{eur(money.missingCents, locale)}</b><span>{t("build.works.missing")}</span></div>
      </div>
      <div className="two">
        <div className="panel">
          <h2>{t("build.works.reports")}</h2>
          {reports.length ? reports.map((r) => (
            <p key={r.id}>
              <b>{cat.label("cg_stages", r.stage_key)}</b> · {fdate(r.decided_at)} · {r.inspector_name}
              {r.status === "corrections" && <> · <span className="bd bad">{t("build.reports.corrections")}</span></>}
              <br />
              <span className="meta">{r.assessment}</span>
            </p>
          )) : <p className="meta">{t("build.works.noReports")}</p>}
        </div>
        <div className="panel">
          <h2>{t("build.works.problem")}</h2>
          <p>{t("build.works.guarantee", { name: mediatorFirst })}</p>
          <div className="row">
            <SosButton mediatorFirst={mediatorFirst} />
            <Link className="btn ghost" href="/construir/familia/mediadora">{t("build.works.talk", { name: mediatorFirst })}</Link>
          </div>
          <p className="note" style={{ marginTop: 10 }}>{t("build.works.sla")}</p>
        </div>
      </div>
      {work && <PartyWorkPanel w={work} t={t} locale={locale} canDecide />}
    </>
  );
}
