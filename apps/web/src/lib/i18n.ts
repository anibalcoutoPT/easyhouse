import "server-only";
import { cookies } from "next/headers";
import { DEFAULT_LOCALE, isLocale, t as translate, type Locale, type MessageKey } from "@easyhouse/i18n";

export const LANG_COOKIE = "easyhouse-lang";

export async function getLocale(): Promise<Locale> {
  const value = (await cookies()).get(LANG_COOKIE)?.value;
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

export type T = (key: MessageKey | `${string}.${string}`, vars?: Record<string, string | number>) => string;

/** const t = await getT(); t("auth.title") — chaves dinâmicas (`tab.${…}`) são verificadas nos testes do shared. */
export async function getT(): Promise<T> {
  const locale = await getLocale();
  return (key, vars) => translate(key as MessageKey, locale, vars);
}
