import pt from "./pt.json";
import en from "./en.json";

// Para acrescentar um idioma: criar xx.json com as mesmas chaves e juntá-lo aqui, com a key da lista
// "Línguas da interface" (ui_languages). O pt-PT é a língua principal e a de recurso.
export const dictionaries = { "pt-PT": pt, en } as const;
export type Locale = keyof typeof dictionaries;
export type MessageKey = keyof typeof pt;
export const DEFAULT_LOCALE: Locale = "pt-PT";
export const LOCALES = Object.keys(dictionaries) as Locale[];

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && value in dictionaries;
}

/** Aceita valores antigos ou do sistema ("pt", "pt-pt", "en-GB") e devolve uma língua com dicionário, ou null. */
export function toLocale(value: unknown): Locale | null {
  if (typeof value !== "string" || !value) return null;
  if (isLocale(value)) return value;
  const v = value.toLowerCase();
  if (v === "pt" || v === "pt-pt") return "pt-PT";
  const base = v.split(/[-_]/)[0];
  return LOCALES.find((l) => l.toLowerCase() === base) ?? null;
}

/** t("auth.submit", "en") — cai para PT se faltar a chave noutro idioma. */
export function t(key: MessageKey, locale: Locale = DEFAULT_LOCALE, vars?: Record<string, string | number>): string {
  const dict = (dictionaries[locale] ?? pt) as Record<string, string>;
  let text = dict[key] ?? (pt as Record<string, string>)[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v));
  return text;
}
