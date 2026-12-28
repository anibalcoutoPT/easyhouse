import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getLocales } from "expo-localization";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEFAULT_LOCALE, toLocale, t as translate, type Locale, type MessageKey } from "@easyhouse/i18n";

const KEY = "easyhouse-lang";
const device = getLocales()[0];
const initial: Locale = toLocale(device?.languageTag) ?? toLocale(device?.languageCode) ?? DEFAULT_LOCALE;

const I18nContext = createContext<{
  locale: Locale;
  setLocale: (l: Locale) => void;
  // Como na web: aceita chaves dinâmicas (`tab.${id}`, `role.${area}.${role}`); falta de chave mostra a própria chave.
  t: (key: MessageKey | `${string}.${string}`, vars?: Record<string, string | number>) => string;
}>({ locale: initial, setLocale: () => {}, t: (k) => k });

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(initial);

  // Recupera a escolha guardada (uma vez, ao abrir a app)
  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => {
      const l = toLocale(v);
      if (l) setLocaleState(l);
    });
  }, []);

  const setLocale = (l: Locale) => {
    setLocaleState(l);
    AsyncStorage.setItem(KEY, l);
  };

  return (
    <I18nContext.Provider value={{ locale, setLocale, t: (k, vars) => translate(k as MessageKey, locale, vars) }}>
      {children}
    </I18nContext.Provider>
  );
}

export const useI18n = () => useContext(I18nContext);
