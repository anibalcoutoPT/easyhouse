import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { BOOKING_TRACK, CATEGORY_ICON, formatRating, trackIndex, type BookingStatus } from "@easyhouse/shared";
import { useColors } from "@/lib/theme";
import { useI18n } from "@/lib/i18n";
import { Badge, Row, T, Track } from "@/components/ui";

// Peças pequenas de Serviços (ico, stars, pbadges, btrack e .bd de estado do protótipo),
// as mesmas de apps/web/src/components/services/bits.tsx.

export function CategoryIcon({ category, size = 20, color }: { category: string; size?: number; color?: string }) {
  const c = useColors();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={CATEGORY_ICON[category] ?? CATEGORY_ICON.handyman} stroke={color ?? c.acc2} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function Stars({ rating }: { rating: number }) {
  const { t, locale } = useI18n();
  const c = useColors();
  if (!rating) return <T size={14} tone="mut">{t("services.noReviews")}</T>;
  return <T size={14} weight="bold" style={{ color: c.warn }}>★ {formatRating(rating, locale)}</T>;
}

export function Avatar({ name, small }: { name: string; small?: boolean }) {
  const c = useColors();
  const parts = name.split(/\s+/).filter(Boolean);
  const ini = ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1]![0] : "")).toUpperCase();
  const d = small ? 38 : 52;
  return (
    <View style={{ width: d, height: d, borderRadius: d / 2, backgroundColor: c.acct, alignItems: "center", justifyContent: "center" }}
      importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <T weight="bold" size={small ? 13 : 17} style={{ color: c.acc2 }}>{ini}</T>
    </View>
  );
}

/** pbadges(p): verificado, garantia 30 dias, urgências. */
export function ProBadges({ active, urgent }: { active: boolean; urgent: boolean }) {
  const { t } = useI18n();
  return (
    <Row gap={6}>
      {active ? <Badge kind="ver" label={t("services.badge.verified")} /> : <Badge kind="warn" label={t("services.badge.pending")} />}
      <Badge kind="eco" label={t("services.badge.guarantee")} />
      {urgent && <Badge kind="cg" label={t("services.badge.urgent")} />}
    </Row>
  );
}

const STATUS_KIND: Partial<Record<BookingStatus, "eco" | "bad" | "warn">> = { paid: "eco", reviewed: "eco", cancelled: "bad", disputed: "warn" };

export function StatusBadge({ status }: { status: BookingStatus }) {
  const { t } = useI18n();
  return <Badge kind={STATUS_KIND[status] ?? "cg"} label={t(`booking.status.${status}`)} />;
}

/** Linha de estado da marcação (btrack): 5 passos. */
export function BookingTrack({ status }: { status: BookingStatus }) {
  const { t } = useI18n();
  const allDone = status === "paid" || status === "reviewed";
  return <Track steps={BOOKING_TRACK.map((s) => t(`booking.status.${s}`))} current={allDone ? BOOKING_TRACK.length : trackIndex(status)} />;
}
