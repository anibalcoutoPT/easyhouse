import "server-only";
import { cookies } from "next/headers";
import { DEFAULT_LOCALE, isLocale, t as translate, type Locale, type MessageKey } from "@easyhouse/i18n";

export const LANG_COOKIE = "easyhouse-lang";

export async function getLocale(): Promise<Locale> {
  const value = (await cookies()).get(LANG_COOKIE)?.value;
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

/** const t = await getT(); t("auth.title") */
export async function getT() {
  const locale = await getLocale();
  return (key: MessageKey, vars?: Record<string, string | number>) => translate(key, locale, vars);
}
