import { formatEur } from "@easyhouse/shared";

// Rótulos de Construir (cópia de apps/web/src/lib/build/labels.ts; recebem o t() e o idioma de quem chama).
type T = (key: `${string}.${string}`, vars?: Record<string, string | number>) => string;

const intl = (locale: string) => (locale === "en" ? "en-GB" : "pt-PT");

export const eur = (cents: number, locale: string) => formatEur(cents, locale);

/** num() do protótipo: euros inteiros sem símbolo ("1 250"). */
export const num = (cents: number, locale: string) => Math.round(cents / 100).toLocaleString(intl(locale));

/** fdate(): "15/02/2027". */
export function fdate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

/** "28/11" a partir de uma data/hora, na hora de Lisboa. */
export function dayMonth(iso: string, locale: string): string {
  return new Date(iso).toLocaleDateString(intl(locale), { day: "2-digit", month: "2-digit", timeZone: "Europe/Lisbon" });
}

export function hourMinute(iso: string, locale: string): string {
  return new Date(iso).toLocaleTimeString(intl(locale), { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Lisbon" });
}

export const solutionLabel = (t: T, key: string) => t(`build.solution.${key}`);
export const solutionsLabel = (t: T, keys: readonly string[]) => keys.map((k) => solutionLabel(t, k)).join(", ");
export const typologyLabel = (t: T, key: string) => t(`build.typology.${key}`);

/** "100 000 a 130 000 €" */
export function budgetLabel(t: T, locale: string, minCents: number, maxCents: number): string {
  return t("build.budgetRange", { min: num(minCents, locale), max: eur(maxCents, locale) });
}
