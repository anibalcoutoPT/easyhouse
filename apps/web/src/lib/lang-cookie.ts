/** Guarda a língua escolhida (cookie lido pelo servidor em getLocale) e atualiza o <html lang>. */
export function saveLangChoice(key: string) {
  document.cookie = `easyhouse-lang=${key}; path=/; max-age=31536000; samesite=lax`;
  document.documentElement.lang = key;
}
