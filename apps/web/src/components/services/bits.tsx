import { CATEGORY_ICON, formatRating, trackIndex, BOOKING_TRACK, type BookingStatus } from "@easyhouse/shared";

// Peças pequenas de Serviços (ico, stars, pbadges, btrack e .bd de estado do protótipo).
// Recebem já os textos traduzidos, para servirem tanto em Server como em Client Components.
type T = (key: `${string}.${string}`, vars?: Record<string, string | number>) => string;

/** Ícone de traço da profissão (ico(cat) do protótipo). */
export function CategoryIcon({ category }: { category: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={CATEGORY_ICON[category] ?? CATEGORY_ICON.handyman} />
    </svg>
  );
}

/** ★ 4,9 ou "sem avaliações". */
export function Stars({ rating, locale, t }: { rating: number; locale: string; t: T }) {
  if (!rating) return <span className="meta">{t("services.noReviews")}</span>;
  return <span className="stars">★ {formatRating(rating, locale)}</span>;
}

/** pbadges(p): verificado, garantia 30 dias, urgências. */
export function ProBadges({ active, urgent, t }: { active: boolean; urgent: boolean; t: T }) {
  return (
    <div className="badges">
      {active ? <span className="bd ver">{t("services.badge.verified")}</span> : <span className="bd warn">{t("services.badge.pending")}</span>}
      <span className="bd eco">{t("services.badge.guarantee")}</span>
      {urgent && <span className="bd cg">{t("services.badge.urgent")}</span>}
    </div>
  );
}

const STATUS_TONE: Partial<Record<BookingStatus, string>> = { paid: "bd eco", reviewed: "bd eco", cancelled: "bd bad", disputed: "bd warn" };

/** Etiqueta do estado da marcação (BLB do protótipo). */
export function StatusBadge({ status, t }: { status: BookingStatus; t: T }) {
  return <span className={STATUS_TONE[status] ?? "bd cg"}>{t(`booking.status.${status}`)}</span>;
}

/** Linha de estado (btrack): 5 passos. */
export function BookingTrack({ status, t }: { status: BookingStatus; t: T }) {
  const k = trackIndex(status);
  const allDone = status === "paid" || status === "reviewed";
  return (
    <ol className="track track5" aria-label={t("services.track.aria")}>
      {BOOKING_TRACK.map((s, i) => {
        const cls = i < k || allDone ? "st done" : i === k ? "st now" : "st";
        return (
          <li key={s} className={cls} aria-current={i === k && !allDone ? "step" : undefined}>
            <b>{t(`booking.status.${s}`)}</b>
          </li>
        );
      })}
    </ol>
  );
}
