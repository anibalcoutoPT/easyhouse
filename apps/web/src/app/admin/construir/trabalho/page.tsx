import Link from "next/link";
import { OFFICIAL_LINKS } from "@easyhouse/shared";
import { getT } from "@/lib/i18n";
import { requireAreaAdmin } from "@/lib/admin/guard";
import { expiringBusinesses, offersInReview, openReports, pendingBusinesses, pendingFileCleanup, workSettings, workStats, type AdminBusiness } from "@/lib/admin/work";
import { fdate } from "@/lib/build/labels";
import { getCatalog } from "@/lib/catalog";
import { CleanupButton, ReportButtons, ReviewOfferButtons, SettingForm, VerifyBusiness } from "./WorkAdminActions";

// /admin/construir/trabalho — backoffice do Trabalho (administração de Construir e Direção): fila de verificação
// de perfis profissionais, verificações a expirar, ofertas em revisão, denúncias, configuração, números e IEFP.
export default async function Page() {
  await requireAreaAdmin("build");
  const [t, cat, pending, expiring, review, reports, stats, settings, cleanup] = await Promise.all([
    getT(), getCatalog(), pendingBusinesses(), expiringBusinesses(), offersInReview(), openReports(), workStats(), workSettings(), pendingFileCleanup(),
  ]);
  const year = new Date().getFullYear();
  const totals = stats.reduce((a, s) => ({ offers: a.offers + s.active_offers, interested: a.interested + s.interested, hires: a.hires + s.hires }), { offers: 0, interested: 0, hires: 0 });

  const businessBlock = (b: AdminBusiness) => (
    <>
      <h3>{b.legal_name}</h3>
      <p className="meta">
        {t(`work.biz.kind.${b.kind}` as "work.biz.kind.company")} · {t("work.admin.nif", { nif: b.nif })}
        {b.impic_number ? ` · ${t("work.admin.impic", { number: b.impic_number, kind: b.impic_kind ? t(`work.biz.impicKind.${b.impic_kind}` as "work.biz.impicKind.alvara") : "—" })}` : ""}
      </p>
      <p className="meta">
        {t("work.admin.insurance", { insurer: b.insurance_insurer ?? "—", date: b.insurance_valid_until ? fdate(b.insurance_valid_until) : "—" })}
        {" · "}{b.insurance_url ? <a href={b.insurance_url} target="_blank" rel="noreferrer">{t("work.admin.openPolicy")}</a> : t("work.admin.noPolicy")}
      </p>
      <p className="meta">{b.hq_name ?? "—"} · {b.phone ?? "—"} · {b.email ?? b.owner_email ?? "—"}</p>
      <p className="meta">
        <a href={OFFICIAL_LINKS.impicSearch} target="_blank" rel="noreferrer">{t("work.admin.searchImpic")}</a>
        {" · "}<a href={OFFICIAL_LINKS.finances} target="_blank" rel="noreferrer">{t("work.admin.searchFinances")}</a>
      </p>
    </>
  );

  return (
    <>
      <h1>{t("work.admin.title")}</h1>
      <p className="sub">{t("work.admin.sub")}</p>

      <div className="stats">
        <div className="stat"><b>{totals.offers}</b><span>{t("work.admin.kpi.offers")}</span></div>
        <div className="stat"><b>{totals.interested}</b><span>{t("work.admin.kpi.interested")}</span></div>
        <div className="stat"><b>{totals.hires}</b><span>{t("work.admin.kpi.hires")}</span></div>
      </div>

      <h2>{t("work.admin.queue", { n: pending.length })}</h2>
      <div className="list">
        {pending.length ? pending.map((b) => (
          <div className="panel" key={b.id} data-testid="pending-business" data-name={b.legal_name}>
            {businessBlock(b)}
            <VerifyBusiness id={b.id} />
          </div>
        )) : <p className="meta">{t("work.admin.queueEmpty")}</p>}
      </div>

      <h2>{t("work.admin.expiring", { n: expiring.length })}</h2>
      <div className="list">
        {expiring.length ? expiring.map((b) => (
          <div className="panel" key={b.id} data-testid="expiring-business">
            {businessBlock(b)}
            <p><span className="bd warn">{t("work.admin.expiresOn", { date: b.expires_at ? fdate(b.expires_at) : "—" })}</span></p>
            <VerifyBusiness id={b.id} />
          </div>
        )) : <p className="meta">{t("work.admin.expiringEmpty")}</p>}
      </div>

      <h2>{t("work.admin.review", { n: review.length })}</h2>
      <div className="list">
        {review.length ? review.map((o) => (
          <div className="panel" key={o.id} data-testid="review-offer">
            <h3>{o.business} · {o.concelho}</h3>
            <p className="meta">{t(`work.offers.${o.kind}` as "work.offers.employment")} · {fdate(o.created_at)}</p>
            {o.review_reason?.startsWith("banned_terms:") && (
              <p><span className="bd warn">{t("work.biz.reviewReason", { terms: o.review_reason.slice(13).split(",").map((k) => cat.label("banned_terms", k)).join(", ") })}</span></p>
            )}
            {o.notes && <blockquote>{o.notes}</blockquote>}
            <ReviewOfferButtons id={o.id} />
          </div>
        )) : <p className="meta">{t("work.admin.reviewEmpty")}</p>}
      </div>

      <h2>{t("work.admin.reports", { n: reports.length })}</h2>
      <div className="list">
        {reports.length ? reports.map((r) => (
          <div className="panel" key={r.id} data-testid="work-report">
            <h3>{cat.label("report_reasons", r.reason)}</h3>
            <p className="meta">{t(`work.admin.target.${r.target_kind}` as "work.admin.target.offer")}{r.business ? ` · ${r.business}` : ""} · {fdate(r.created_at)}</p>
            {r.details && <blockquote>{r.details}</blockquote>}
            {r.offer_notes && <p className="meta">{r.offer_notes}</p>}
            <ReportButtons id={r.id} />
          </div>
        )) : <p className="meta">{t("work.admin.reportsEmpty")}</p>}
      </div>

      <h2>{t("work.admin.settings")}</h2>
      <div className="list">
        <SettingForm settingKey="min_wage_monthly_cents" label={t("work.admin.minWage")} value={settings.minWageCents} unit="eur" />
        <SettingForm settingKey="verification_months" label={t("work.admin.verificationMonths")} value={settings.verificationMonths} unit="months" />
      </div>
      <p className="meta"><Link href="/admin/construir/listas">{t("work.admin.lists")}</Link></p>
      <CleanupButton count={cleanup} />

      <h2>{t("work.admin.stats")}</h2>
      {stats.length ? (
        <table className="acc" data-testid="work-stats">
          <thead><tr><th>{t("work.admin.col.district")}</th><th>{t("work.admin.col.trade")}</th><th>{t("work.admin.kpi.offers")}</th><th>{t("work.admin.kpi.interested")}</th><th>{t("work.admin.kpi.hires")}</th></tr></thead>
          <tbody>
            {stats.map((s) => (
              <tr key={`${s.district}-${s.trade}`}><td>{s.district}</td><td>{cat.label("trades", s.trade)}</td><td>{s.active_offers}</td><td>{s.interested}</td><td>{s.hires}</td></tr>
            ))}
          </tbody>
        </table>
      ) : <p className="meta">{t("work.admin.statsEmpty")}</p>}

      <h2>{t("work.admin.iefp")}</h2>
      <p className="meta">{t("work.admin.iefpBody")}</p>
      <p className="meta">{t("work.admin.iefpRgpd")}</p>
      <div className="row">
        <a className="btn ghost" href={`/api/admin/trabalho/iefp?year=${year - 1}`}>{t("work.admin.iefpDownload", { year: year - 1 })}</a>
        <a className="btn ghost" href={`/api/admin/trabalho/iefp?year=${year}`}>{t("work.admin.iefpDownload", { year })}</a>
      </div>
    </>
  );
}
