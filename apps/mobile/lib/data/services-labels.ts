import { formatEur, slotParts, type BookingKind, type Catalog } from "@easyhouse/shared";

// Rótulos de Serviços (cópia de apps/web/src/lib/services/labels.ts; recebem o t() e o idioma de quem chama).
type T = (key: `${string}.${string}`, vars?: Record<string, string | number>) => string;

export function eur(cents: number, locale: string): string {
  return formatEur(cents, locale);
}

/** "Hoje 16:00", "Amanhã 09:00", "Qui 15:00", "18/11 10:00". */
export function slotLabel(t: T, locale: string, iso: string): string {
  const p = slotParts(iso, locale);
  if (p.kind === "today") return t("slot.today", { time: p.time });
  if (p.kind === "tomorrow") return t("slot.tomorrow", { time: p.time });
  return t("slot.day", { day: p.day, time: p.time });
}

/** "12 min" / "1 h" / "—". */
export function responseLabel(t: T, minutes: number | null): string {
  if (!minutes) return "—";
  return minutes < 60 ? t("services.resp.min", { n: minutes }) : t("services.resp.h", { n: Math.round(minutes / 60) });
}

interface BookingLike {
  kind: BookingKind;
  service_key: string | null;
  urgency_key: string | null;
  title: string | null;
  schedule_note: string | null;
  slot_starts_at: string | null;
  created_at: string;
}

/** Nome do serviço de uma marcação (b.serv no protótipo). */
export function bookingTitle(t: T, cat: Catalog, b: BookingLike): string {
  if (b.kind === "service" && b.service_key) return cat.label("service_catalog", b.service_key);
  if (b.kind === "urgent" && b.urgency_key) return t("services.urgentTitle", { type: cat.label("urgency_types", b.urgency_key) });
  if (b.kind === "quote") return b.title ?? "";
  return t("services.visit");
}

/** Quando (b.quando no protótipo). */
export function bookingWhen(t: T, locale: string, b: BookingLike): string {
  if (b.kind === "quote" && !b.slot_starts_at) return t("services.when.toArrange", { duration: b.schedule_note ?? "" });
  if (b.kind === "urgent" && b.slot_starts_at) {
    const min = Math.max(1, Math.round((Date.parse(b.slot_starts_at) - Date.parse(b.created_at)) / 60_000));
    return t("services.when.urgent", { min });
  }
  return b.slot_starts_at ? slotLabel(t, locale, b.slot_starts_at) : "—";
}
