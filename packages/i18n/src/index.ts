import pt from "./pt.json";
import en from "./en.json";

// Para acrescentar um idioma: criar xx.json com as mesmas chaves e juntá-lo aqui.
export const dictionaries = { pt, en } as const;
export type Locale = keyof typeof dictionaries;
export type MessageKey = keyof typeof pt;
export const DEFAULT_LOCALE: Locale = "pt";
export const LOCALES = Object.keys(dictionaries) as Locale[];

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && value in dictionaries;
}

/** t("auth.submit", "en") — cai para PT se faltar a chave noutro idioma. */
export function t(key: MessageKey, locale: Locale = DEFAULT_LOCALE, vars?: Record<string, string | number>): string {
  const dict = dictionaries[locale] as Record<string, string>;
  let text = dict[key] ?? (pt as Record<string, string>)[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v));
  return text;
}
