import Link from "next/link";
import { formatEur } from "@easyhouse/shared";
import { getLocale, getT } from "@/lib/i18n";
import { getMyPlan, getMyWorks } from "@/lib/site/data";
import { ChapterAlert, Light, ProNotice } from "@/components/site/bits";
import { HouseSvg, HOUSE_STAGES } from "@/components/drawings/HouseSvg";
import { EmptyState } from "@/components/ui/EmptyState";
import { getCatalog } from "@/lib/catalog";

// /construir/construtor/gestao — Gestão da obra (ecrã 6): as obras com semáforo, casa a crescer, dinheiro e alertas.
// Os números vêm de my_works() (só o construtor dono da obra os recebe).
export default async function Page() {
  const [t, locale, works, plan] = await Promise.all([getT(), getLocale(), getMyWorks(), getMyPlan()]);
  const cat = await getCatalog();
  const active = works.filter((w) => w.active);
  const closed = works.filter((w) => !w.active);
  const readOnly = active.some((w) => !w.writable);

  return (
    <>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>{t("tab.build.builder.gestao")}</h1>
        <div className="row">
          <Link className="btn ghost" href="/construir/construtor/gestao/equipa">{t("site.crew.title")}</Link>
          {plan?.is_pro && <Link className="btn" href="/construir/construtor/gestao/nova" data-testid="new-external">{t("site.ext.new")}</Link>}
        </div>
      </div>
      <p className="sub">{t("site.list.sub")}</p>
      {readOnly && <ProNotice message={t("plan.notice.tooManyWorks", { n: plan?.free_max_works ?? 2 })} t={t} />}
      {active.length === 0 && <EmptyState icon="home" title={t("site.noWorks.title")} body={t("site.noWorks.body")} />}
      <div className="grid">
        {active.map((w) => (
          <Link key={w.work_id} href={`/construir/construtor/gestao/${w.work_id}`} className="card workcard" data-testid="work-card" style={{ textDecoration: "none", color: "inherit" }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <Light light={w.light} t={t} />
              <span className={w.kind === "external" ? "bd" : "bd cg"}>{t(`site.kind.${w.kind}`)}</span>
            </div>
            <div className="nm">{w.title}</div>
            <div className="meta">
              {w.municipality ? `${w.municipality} · ` : ""}{t("site.progress", { pct: w.progress_pct })} · {w.delay_days > 0 ? t("site.delay", { n: w.delay_days }) : t("site.onTime")}
            </div>
            <HouseSvg done={Math.floor((w.progress_pct / 100) * HOUSE_STAGES)} label={t("house.aria", { done: Math.floor((w.progress_pct / 100) * HOUSE_STAGES) })} />
            <div className="nums">
              <span><b>{formatEur(w.received_cents, locale)}</b>{t("site.money.received")}</span>
              <span><b>{formatEur(w.spent_cents, locale)}</b>{t("site.money.spent")}</span>
              <span><b>{formatEur(w.to_receive_cents, locale)}</b>{t("site.money.toReceive")}</span>
            </div>
            <ChapterAlert w={w} t={t} cat={cat} />
            <div className="row">
              {w.open_entries > 0 && <span className="bd warn">{t("site.today.open", { n: w.open_entries })}</span>}
              {w.pending_change_orders > 0 && <span className="bd">{t("site.extra.pending", { n: w.pending_change_orders })}</span>}
              {!w.writable && <span className="bd bad">{t("site.readOnlyBadge")}</span>}
            </div>
          </Link>
        ))}
      </div>
      {!plan?.is_pro && <p className="note" style={{ marginTop: 16 }}>{t("site.ext.proOnly")} <Link href="/construir/construtor/plano">{t("plan.cta.upgrade")}</Link></p>}
      {closed.length > 0 && (
        <>
          <h2 style={{ marginTop: 24 }}>{t("site.list.closed")}</h2>
          <div className="list">
            {closed.map((w) => (
              <Link className="item" key={w.work_id} href={`/construir/construtor/gestao/${w.work_id}`}>
                <span className="tx"><b>{w.title}</b></span>
                <span className="meta">{formatEur(w.spent_cents, locale)}</span>
              </Link>
            ))}
          </div>
        </>
      )}
    </>
  );
}
