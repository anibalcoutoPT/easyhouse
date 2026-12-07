import type { T } from "@/lib/i18n";

// Prazos no backoffice como no protótipo ("Responder até amanhã, 10:00"), na hora de Lisboa.
const intl = (locale: string) => (locale === "en" ? "en-GB" : "pt-PT");
const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Europe/Lisbon" });

export function whenLabel(t: T, locale: string, at: Date | string, now = new Date()): string {
  const d = typeof at === "string" ? new Date(at) : at;
  const time = d.toLocaleTimeString(intl(locale), { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Lisbon" });
  const tomorrow = new Date(now.getTime() + 86_400_000);
  if (dayKey(d) === dayKey(now)) return t("admin.build.when.today", { time });
  if (dayKey(d) === dayKey(tomorrow)) return t("admin.build.when.tomorrow", { time });
  const date = d.toLocaleDateString(intl(locale), { day: "2-digit", month: "2-digit", timeZone: "Europe/Lisbon" });
  return t("admin.build.when.other", { date, time });
}
