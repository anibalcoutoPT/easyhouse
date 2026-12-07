"use client";
import { createContext, useCallback, useContext } from "react";
import { DEFAULT_LOCALE, t as translate, type Locale, type MessageKey } from "@easyhouse/i18n";

// Traduções nos componentes de cliente. O idioma vem do servidor (cookie) pelo layout raiz.
const LocaleCtx = createContext<Locale>(DEFAULT_LOCALE);

export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <LocaleCtx.Provider value={locale}>{children}</LocaleCtx.Provider>;
}

export function useLocale(): Locale {
  return useContext(LocaleCtx);
}

/** const t = useT(); t("auth.title") — aceita chaves dinâmicas (ex.: `room.${id}`) já validadas nos testes. */
export function useT() {
  const locale = useLocale();
  return useCallback(
    (key: MessageKey | `${string}.${string}`, vars?: Record<string, string | number>) =>
      translate(key as MessageKey, locale, vars),
    [locale],
  );
}
