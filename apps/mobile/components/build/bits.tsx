import type { ReactNode } from "react";
import { View } from "react-native";
import { JOURNEY_PHASES, formatRating, type Catalog } from "@easyhouse/shared";
import type { Builder, ProjectStage } from "@/lib/data/build";
import { eur, fdate, num, solutionsLabel } from "@/lib/data/build-labels";
import { useI18n } from "@/lib/i18n";
import { useColors } from "@/lib/theme";
import { Icon } from "@/components/Icon";
import { Badge, Card, KV, Row, T } from "@/components/ui";
import { useCatalog } from "@/lib/catalog";

// Peças de Construir (badges, card, journey, track do protótipo), como apps/web/src/components/build/bits.tsx.

type Tr = (key: `${string}.${string}`, vars?: Record<string, string | number>) => string;
type Params = Record<string, string | number> | null;

export function BuilderStars({ rating }: { rating: number }) {
  const { t, locale } = useI18n();
  const c = useColors();
  if (!rating) return <T size={14} tone="mut">{t("build.noReviews")}</T>;
  return <T size={14} weight="bold" style={{ color: c.warn }}>★ {formatRating(rating, locale)}</T>;
}

export function BuilderBadges({ b }: { b: Pick<Builder, "status" | "is_eco" | "is_certified_guaranteed"> }) {
  const { t } = useI18n();
  return (
    <Row gap={6}>
      {b.status === "active" ? <Badge kind="ver" label={t("build.badge.verified")} /> : <Badge kind="warn" label={t("build.badge.pending")} />}
      {b.is_eco && <Badge kind="eco" label={t("build.badge.eco")} />}
      {b.is_certified_guaranteed && <Badge kind="cg" label={t("build.badge.guaranteed")} />}
    </Row>
  );
}

/** Cartão do construtor (V.casa_familia_explorar e "Como as famílias o veem"). */
export function BuilderCard({ b, children, showLocation = true }: { b: Builder; children?: ReactNode; showLocation?: boolean }) {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  return (
    <Card>
      <T weight="bold" size={16.5}>{b.trading_name}</T>
      {showLocation && <T size={14} tone="mut">{b.municipality}, {b.district} · {solutionsLabel(cat, b.solutions)}</T>}
      <BuilderBadges b={b} />
      <Row>
        <BuilderStars rating={b.rating} />
        <T size={14} tone="mut">
          {showLocation ? t("build.reviewsReliability", { n: b.reviews_count, rel: b.reliability_score }) : t("build.reliability", { rel: b.reliability_score })}
        </T>
      </Row>
      <KV items={[
        { label: t("build.priceM2"), value: `${num(b.price_min_m2_cents, locale)}–${num(b.price_max_m2_cents, locale)}` },
        { label: t("build.start"), value: fdate(b.next_start_date).slice(3) },
        { label: t("build.works"), value: t("build.ongoing", { n: b.ongoing_works }) },
      ]} />
      {children}
    </Card>
  );
}

/** journey(f): as 6 fases, concluídas / em curso / a seguir. */
export function Journey({ stage }: { stage: number }) {
  const { t } = useI18n();
  const c = useColors();
  return (
    <View style={{ borderWidth: 1, borderColor: c.line, borderRadius: 10, overflow: "hidden" }} accessibilityLabel={t("build.journeyAria")}>
      {JOURNEY_PHASES.map((k, i) => {
        const done = i < stage;
        const now = i === stage;
        return (
          <View key={k} style={{ flexDirection: "row", gap: 10, alignItems: "center", padding: 10, backgroundColor: now ? c.acct : c.bg, borderBottomWidth: i < JOURNEY_PHASES.length - 1 ? 1 : 0, borderColor: c.line }}>
            <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: done ? c.mint : now ? c.acc : c.line2, alignItems: "center", justifyContent: "center" }}>
              {done && <Icon name="check" size={12} color="#fff" strokeWidth={3} />}
            </View>
            <T weight={now ? "bold" : "semibold"} style={{ flex: 1 }}>{i + 1}. {t(`build.phase.${k}`)}</T>
            <T size={13} tone={done ? "eco" : now ? "acc" : "mut"}>{done ? t("build.phaseDone") : now ? t("build.phaseNow") : t("build.phaseNext")}</T>
          </View>
        );
      })}
    </View>
  );
}

/** track(): as 7 etapas da obra, com % e valor e o estado de cada uma. */
export function StageTrack({ stages, contractCents }: { stages: ProjectStage[]; contractCents: number }) {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const c = useColors();
  const tone = (s: string) => (s === "paid" ? c.mint : s === "inspection" ? c.acc : s === "in_progress" ? c.warn : s === "corrections" ? c.bad : c.line2);
  return (
    <View style={{ borderWidth: 1, borderColor: c.line, borderRadius: 10, overflow: "hidden" }} accessibilityLabel={t("build.stagesAria")}>
      {stages.map((s, i) => (
        <View key={s.id} style={{ flexDirection: "row", gap: 10, alignItems: "center", padding: 10, borderBottomWidth: i < stages.length - 1 ? 1 : 0, borderColor: c.line }}>
          <View style={{ width: 6, alignSelf: "stretch", borderRadius: 3, backgroundColor: tone(s.status) }} />
          <View style={{ flex: 1 }}>
            <T weight="semibold">{s.ord}. {cat.label("cg_stages", s.name_key)}</T>
            <T size={13} tone="mut">{s.pct}% · {eur(Math.round((s.pct * contractCents) / 100), locale)}</T>
          </View>
          <T size={13} weight="bold" style={{ color: tone(s.status) === c.line2 ? c.mut : tone(s.status) }}>{t(`build.stageStatus.${s.status}`)}</T>
        </View>
      ))}
    </View>
  );
}

/** Texto de uma mensagem: as geradas pela plataforma (body_key) são traduzidas; as outras, como foram escritas. */
export function messageText(t: Tr, cat: Catalog, m: { body: string; body_key: string | null; body_params: Params }): string {
  const p = m.body_params ?? {};
  if (m.body_key === "build.auto.stageApproved") return t("build.auto.stageApproved", { stage: cat.label("cg_stages", String(p.stage)) });
  if (m.body_key === "build.auto.sos") return t("build.auto.sos", { text: m.body });
  return m.body;
}

export function familyAlert(t: Tr, f: { alert: string | null; alert_key: string | null }): string | null {
  return f.alert_key ? t(f.alert_key as `${string}.${string}`) : f.alert;
}

export function familyNext(t: Tr, f: { next_action: string | null; next_action_key: string | null; next_action_params: Params }): string {
  if (f.next_action_key) return t(f.next_action_key as `${string}.${string}`, f.next_action_params ?? {});
  return f.next_action ?? "—";
}
