import { StyleSheet, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { CHAPTER_ALERT_PCT, formatEur } from "@easyhouse/shared";
import type { MessageKey } from "@easyhouse/i18n";
import { useI18n } from "@/lib/i18n";
import { useColors } from "@/lib/theme";
import type { MyWork } from "@/lib/data/site";
import { Button, Chip, Panel, Row, Stats, T } from "@/components/ui";
import { useCatalog } from "@/lib/catalog";

/** Semáforo da obra: cor + palavra (não depende só da cor). */
export function Light({ light }: { light: MyWork["light"] }) {
  const c = useColors();
  const { t } = useI18n();
  const color = { green: c.mint, yellow: c.warn, red: c.bad }[light];
  return (
    <View style={s.light} accessibilityLabel={t(`site.light.${light}`)}>
      <View style={[s.dot, { backgroundColor: color }]} />
      <T weight="bold" style={{ color }}>{t(`site.light.${light}`)}</T>
    </View>
  );
}

/** Recebido · Gasto · Falta receber. */
export function MoneyStats({ w }: { w: Pick<MyWork, "received_cents" | "spent_cents" | "to_receive_cents"> }) {
  const { t, locale } = useI18n();
  return (
    <Stats items={[
      { value: formatEur(w.received_cents, locale), label: t("site.money.received") },
      { value: formatEur(w.spent_cents, locale), label: t("site.money.spent") },
      { value: formatEur(w.to_receive_cents, locale), label: t("site.money.toReceive") },
    ]} />
  );
}

/** Estado da obra numa linha: semáforo, % construída, atraso. */
export function WorkStatus({ w }: { w: MyWork }) {
  const { t } = useI18n();
  return (
    <Row gap={12}>
      <Light light={w.light} />
      <T tone="mut">{t("site.progress", { pct: w.progress_pct })}</T>
      <T tone={w.delay_days > 0 ? "warn" : "mut"}>{w.delay_days > 0 ? t("site.delay", { n: w.delay_days }) : t("site.onTime")}</T>
    </Row>
  );
}

/** Alerta simples: "A canalização já gastou mais 15% do que o previsto". */
export function ChapterAlert({ w }: { w: MyWork }) {
  const { t } = useI18n();
  const cat = useCatalog();
  if (!w.worst_chapter_key || w.worst_chapter_pct == null || w.worst_chapter_pct < CHAPTER_ALERT_PCT) return null;
  return (
    <T tone="warn" weight="semibold">
      {t("site.alert.chapterOver", { chapter: cat.label("quote_chapters", w.worst_chapter_key), pct: Math.round(w.worst_chapter_pct) })}
    </T>
  );
}

export function WorkChips({ works, current, onChange }: { works: MyWork[]; current: string; onChange: (id: string) => void }) {
  if (works.length < 2) return null;
  return (
    <Row>
      {works.map((w) => <Chip key={w.work_id} label={w.title} selected={w.work_id === current} onPress={() => onChange(w.work_id)} />)}
    </Row>
  );
}

/** Aviso simples do plano Gratuito, com "Passar a Pro" (nada se perde). */
export function ProNotice({ messageKey }: { messageKey: MessageKey }) {
  const { t } = useI18n();
  const router = useRouter();
  return (
    <Panel tint>
      <T weight="semibold">{t(messageKey)}</T>
      <T tone="mut">{t("plan.notice.keep")}</T>
      <Button label={t("plan.cta.upgrade")} icon="star" onPress={() => router.push("/construir/construtor/plano" as Href)} style={{ alignSelf: "flex-start" }} />
    </Panel>
  );
}

const s = StyleSheet.create({
  light: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 14, height: 14, borderRadius: 7 },
});
