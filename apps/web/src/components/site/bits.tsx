import Link from "next/link";
import { CHAPTER_ALERT_PCT, barPct, formatEur, type Catalog, type WorkLight } from "@easyhouse/shared";
import type { BudgetLine, MyWork } from "@/lib/site/data";

// Peças da gestão da obra (web), para Server e Client Components (recebem t()).
type T = (key: `${string}.${string}`, vars?: Record<string, string | number>) => string;

/** Semáforo: cor + palavra (não depende só da cor). */
export function Light({ light, t }: { light: WorkLight; t: T }) {
  return (
    <span className={`light ${light}`} data-testid="work-light" data-light={light}>
      <i aria-hidden="true" />
      {t(`site.light.${light}`)}
    </span>
  );
}

/** Recebido · Gasto · Falta receber. */
export function MoneyStats({ w, t, locale }: { w: Pick<MyWork, "received_cents" | "spent_cents" | "to_receive_cents">; t: T; locale: string }) {
  return (
    <div className="stats">
      <div className="stat"><b data-testid="money-received">{formatEur(w.received_cents, locale)}</b><span>{t("site.money.received")}</span></div>
      <div className="stat"><b data-testid="money-spent">{formatEur(w.spent_cents, locale)}</b><span>{t("site.money.spent")}</span></div>
      <div className="stat"><b data-testid="money-to-receive">{formatEur(w.to_receive_cents, locale)}</b><span>{t("site.money.toReceive")}</span></div>
    </div>
  );
}

export function WorkStatus({ w, t }: { w: MyWork; t: T }) {
  return (
    <div className="row" style={{ gap: 14 }}>
      <Light light={w.light} t={t} />
      <span className="meta">{t("site.progress", { pct: w.progress_pct })}</span>
      <span className={w.delay_days > 0 ? "meta warn-tx" : "meta"}>{w.delay_days > 0 ? t("site.delay", { n: w.delay_days }) : t("site.onTime")}</span>
      <span className="meta">{t("site.deviation", { pct: fmtPct(w.deviation_pct) })}</span>
    </div>
  );
}

export function fmtPct(v: number | null | undefined): string {
  if (v == null) return "–";
  const r = Math.round(v * 10) / 10;
  return `${r > 0 ? "+" : ""}${r.toLocaleString("pt-PT")}%`;
}

/** "A canalização já gastou mais 15% do que o previsto". */
export function ChapterAlert({ w, t, cat }: { w: MyWork; t: T; cat: Catalog }) {
  if (!w.worst_chapter_key || w.worst_chapter_pct == null || w.worst_chapter_pct < CHAPTER_ALERT_PCT) return null;
  return (
    <p className="alert-line" data-testid="chapter-alert">
      {t("site.alert.chapterOver", { chapter: cat.label("quote_chapters", w.worst_chapter_key), pct: Math.round(w.worst_chapter_pct) })}
    </p>
  );
}

/** Orçamentado vs real por capítulo, em barras horizontais HTML/CSS (sem bibliotecas de gráficos). */
export function BudgetBars({ lines, t, cat, locale }: { lines: BudgetLine[]; t: T; cat: Catalog; locale: string }) {
  const shown = lines.filter((l) => l.budget_cents > 0 || l.actual_cents > 0);
  const max = Math.max(1, ...shown.map((l) => Math.max(l.budget_cents, l.actual_cents)));
  return (
    <div className="bvr" role="table" aria-label={t("site.summary.bars")}>
      <div className="bvr-row head" role="row">
        <span role="columnheader">{t("site.expense.chapter")}</span>
        <span role="columnheader">{t("site.summary.budgetVsActual")}</span>
        <span role="columnheader" className="n">{t("site.summary.deviation")}</span>
      </div>
      {shown.map((l) => {
        const over = l.deviation_pct != null && l.deviation_pct >= CHAPTER_ALERT_PCT && l.actual_cents > 0;
        return (
          <div className={`bvr-row${over ? " over" : ""}`} role="row" key={l.chapter_key} data-testid={`bvr-${l.chapter_key}`}>
            <span role="cell">{cat.label("quote_chapters", l.chapter_key)}</span>
            <span role="cell" className="bvr-bars">
              <i className="b" style={{ width: `${barPct(l.budget_cents, max)}%` }} title={formatEur(l.budget_cents, locale)} />
              <i className="a" style={{ width: `${barPct(l.actual_cents, max)}%` }} title={formatEur(l.actual_cents, locale)} />
              <small>{formatEur(l.actual_cents, locale)} / {formatEur(l.budget_cents, locale)}</small>
            </span>
            <span role="cell" className="n">{l.actual_cents > 0 ? fmtPct(l.deviation_pct) : "–"}</span>
          </div>
        );
      })}
      <p className="note"><i className="key b" aria-hidden="true" /> {t("site.summary.budget")} <i className="key a" aria-hidden="true" /> {t("site.summary.actual")}</p>
    </div>
  );
}

/** Aviso simples do plano Gratuito, com "Passar a Pro" (nada se perde). */
export function ProNotice({ message, t }: { message: string; t: T }) {
  return (
    <div className="panel tint pro-notice" data-testid="pro-notice">
      <b>{message}</b>
      <p className="meta">{t("plan.notice.keep")}</p>
      <Link className="btn" href="/construir/construtor/plano">{t("plan.cta.upgrade")}</Link>
    </div>
  );
}
