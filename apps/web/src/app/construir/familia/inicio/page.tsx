import Link from "next/link";
import { JOURNEY_PHASES, projectMoney } from "@easyhouse/shared";
import { getLocale, getT } from "@/lib/i18n";
import { getFamilyHome, getMyFamily } from "@/lib/build/data";
import { dayMonth, eur, hourMinute } from "@/lib/build/labels";
import { HouseSvg, stagesDone } from "@/components/drawings/HouseSvg";
import { Journey } from "@/components/build/bits";
import { Hero } from "@/components/ui/Hero";
import { Avatar, Panel } from "@/components/ui/Form";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { CallButton, TaskList } from "./HomeActions";
import { getCatalog } from "@/lib/catalog";

// /construir/familia/inicio — V.casa_familia_inicio
export default async function Page() {
  const [t, locale, family] = await Promise.all([getT(), getLocale(), getMyFamily()]);
  const cat = await getCatalog();
  if (!family) return <EmptyState icon="home" title={t("build.noFamily")} body={t("build.noFamilyBody")} />;
  const { tasks, appointments, project, unreadMessages } = await getFamilyHome(family.id);
  const mediatorName = family.mediator?.name ?? "";
  const mediatorFirst = mediatorName.split(" ")[0] ?? "";
  const done = project ? stagesDone(project.stages.map((s) => s.status)) : 0;
  const current = project?.stages.find((s) => s.status !== "paid");
  const money = project ? projectMoney(project.contract_value_cents, project.stages) : null;
  const place = `${family.municipality}, ${family.district}`;

  const actions = family.mediator && (
    <>
      <div className="medcard">
        <Avatar name={mediatorName} />
        <div>
          <b>{mediatorName}</b>
          <span className="meta">{t("build.home.mediatorMeta")}</span>
        </div>
      </div>
      <div className="row">
        <Link className="btn" href="/construir/familia/mediadora">
          <Icon name="chat" /> {unreadMessages ? t("build.home.writeUnread", { name: mediatorFirst, n: unreadMessages }) : t("build.home.write", { name: mediatorFirst })}
        </Link>
        <CallButton mediatorFirst={mediatorFirst} />
      </div>
    </>
  );

  return (
    <>
      {project ? (
        <Hero
          kicker={t("build.home.kicker", { place })}
          title={current
            ? t("build.home.title", { done, next: cat.label("cg_stages", current.name_key).toLocaleLowerCase(locale === "en" ? "en-GB" : "pt-PT") })
            : t("build.home.titleKeys", { done })}
          sub={t("build.home.sub", { house: project.title, builder: project.builder?.trading_name ?? "" })}
          picture={<HouseSvg done={done} label={t("house.aria", { done })} />}
          pct={{ value: `${Math.round((done / 7) * 100)}%`, label: t("house.built") }}
        >
          {actions}
        </Hero>
      ) : (
        <Hero
          kicker={t("build.home.kicker", { place })}
          title={t("build.home.titleNoProject", { phase: t(`build.phase.${JOURNEY_PHASES[family.stage] ?? "meet"}`) })}
          picture={<HouseSvg done={0} label={t("house.aria", { done: 0 })} />}
        >
          {actions}
        </Hero>
      )}

      <h2 style={{ marginTop: 22 }}>{t("build.home.journey")}</h2>
      <Journey stage={family.stage} t={t} />

      <div className="two" style={{ marginTop: 16 }}>
        <Panel title={t("build.home.nextSteps")}>
          <TaskList
            mediatorFirst={mediatorFirst}
            tasks={tasks.map((x) => ({ ...x, due: x.due_date ? dayMonth(`${x.due_date}T12:00:00Z`, locale) : "" }))}
          />
        </Panel>
        <div>
          <Panel title={t("build.home.appointments")}>
            {appointments.length ? appointments.map((a) => (
              <div className="when" key={a.id}>
                <b>{dayMonth(a.starts_at, locale)}</b>
                <span>{hourMinute(a.starts_at, locale)}</span>
                <p>{a.subject}</p>
              </div>
            )) : <p className="meta">{t("build.home.noAppointments")}</p>}
          </Panel>
          {money && (
            <Panel tint title={t("build.home.money")}>
              <div className="kv">
                <div>{t("build.money.paid")}<b>{eur(money.paidCents, locale)}</b></div>
                <div>{t("build.money.held")}<b>{eur(money.heldCents, locale)}</b></div>
                <div>{t("build.money.missing")}<b>{eur(money.missingCents, locale)}</b></div>
              </div>
              <Link className="btn ghost" href="/construir/familia/obra" style={{ marginTop: 12 }}>{t("build.home.seeWorks")}</Link>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
