import { JOURNEY_PHASES, formatRating, type Catalog } from "@easyhouse/shared";
import type { Builder, ProjectStage } from "@/lib/build/data";
import { eur, fdate, num, solutionsLabel } from "@/lib/build/labels";

// Peças de Construir (badges, card, journey, track do protótipo). Recebem já o t(), para servirem
// tanto em Server como em Client Components.
type T = (key: `${string}.${string}`, vars?: Record<string, string | number>) => string;

/** ★ 4,7 ou "sem avaliações". */
export function BuilderStars({ rating, locale, t }: { rating: number; locale: string; t: T }) {
  if (!rating) return <span className="meta">{t("build.noReviews")}</span>;
  return <span className="stars">★ {formatRating(rating, locale)}</span>;
}

/** badges(b): Verificado / Em verificação, ECO, Casa Garantida. */
export function BuilderBadges({ b, t }: { b: Pick<Builder, "status" | "is_eco" | "is_certified_guaranteed">; t: T }) {
  return (
    <div className="badges">
      {b.status === "active" ? <span className="bd ver">{t("build.badge.verified")}</span> : <span className="bd warn">{t("build.badge.pending")}</span>}
      {b.is_eco && <span className="bd eco">{t("build.badge.eco")}</span>}
      {b.is_certified_guaranteed && <span className="bd cg">{t("build.badge.guaranteed")}</span>}
    </div>
  );
}

/** Cartão do construtor (V.casa_familia_explorar e "Como as famílias o veem"). */
export function BuilderCard({ b, t, cat, locale, children, showLocation = true }: {
  b: Builder; t: T; cat: Catalog; locale: string; children?: React.ReactNode; showLocation?: boolean;
}) {
  return (
    <article className="card" data-testid="builder-card">
      <div className="nm">{b.trading_name}</div>
      {showLocation && <div className="meta">{b.municipality}, {b.district} · {solutionsLabel(cat, b.solutions)}</div>}
      <BuilderBadges b={b} t={t} />
      <div className="row">
        <BuilderStars rating={b.rating} locale={locale} t={t} />
        <span className="meta">
          {showLocation ? t("build.reviewsReliability", { n: b.reviews_count, rel: b.reliability_score }) : t("build.reliability", { rel: b.reliability_score })}
        </span>
      </div>
      <div className="kv">
        <div>{t("build.priceM2")}<b>{num(b.price_min_m2_cents, locale)}–{num(b.price_max_m2_cents, locale)}</b></div>
        <div>{t("build.start")}<b>{fdate(b.next_start_date).slice(3)}</b></div>
        <div>{t("build.works")}<b>{t("build.ongoing", { n: b.ongoing_works })}</b></div>
      </div>
      {children}
    </article>
  );
}

/** journey(f): as 6 fases, concluídas / em curso / a seguir. */
export function Journey({ stage, t }: { stage: number; t: T }) {
  return (
    <ol className="journey" aria-label={t("build.journeyAria")}>
      {JOURNEY_PHASES.map((k, i) => (
        <li key={k} className={`st ${i < stage ? "done" : i === stage ? "now" : ""}`} aria-current={i === stage ? "step" : undefined}>
          <b>{i + 1}. {t(`build.phase.${k}`)}</b>
          {i < stage ? t("build.phaseDone") : i === stage ? t("build.phaseNow") : t("build.phaseNext")}
        </li>
      ))}
    </ol>
  );
}

const STAGE_CLASS: Record<string, string> = { paid: "paga", inspection: "vistoria", in_progress: "curso", corrections: "correcoes", pending: "" };

/** track(): as 7 etapas da obra, com % e valor. */
export function StageTrack({ stages, contractCents, t, cat, locale }: { stages: ProjectStage[]; contractCents: number; t: T; cat: Catalog; locale: string }) {
  return (
    <ol className="track stages" aria-label={t("build.stagesAria")}>
      {stages.map((s) => (
        <li key={s.id} className={`st ${STAGE_CLASS[s.status] ?? ""}`}>
          <b>{s.ord}. {cat.label("cg_stages", s.name_key)}</b>
          {s.pct}% · {eur(Math.round((s.pct * contractCents) / 100), locale)}
          <div style={{ marginTop: 4, fontWeight: 700 }}>{t(`build.stageStatus.${s.status}`)}</div>
        </li>
      ))}
    </ol>
  );
}

type Params = Record<string, string | number> | null;

/** Texto de uma mensagem: as geradas pela plataforma (body_key) são traduzidas; as outras, como foram escritas. */
export function messageText(t: T, cat: Catalog, m: { body: string; body_key: string | null; body_params: Params }): string {
  const p = m.body_params ?? {};
  if (m.body_key === "build.auto.stageApproved") return t("build.auto.stageApproved", { stage: cat.label("cg_stages", String(p.stage)) });
  if (m.body_key === "build.auto.sos") return t("build.auto.sos", { text: m.body });
  return m.body;
}

/** Alerta da família na carteira (chave da plataforma ou texto livre). */
export function familyAlert(t: T, f: { alert: string | null; alert_key: string | null }): string | null {
  return f.alert_key ? t(f.alert_key as `${string}.${string}`) : f.alert;
}

/** Próxima ação da família (chave da plataforma ou texto livre). */
export function familyNext(t: T, f: { next_action: string | null; next_action_key: string | null; next_action_params: Params }): string {
  if (f.next_action_key) return t(f.next_action_key as `${string}.${string}`, f.next_action_params ?? {});
  return f.next_action ?? "—";
}
