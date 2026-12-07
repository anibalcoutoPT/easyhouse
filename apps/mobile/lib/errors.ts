// As funções da BD devolvem erros como chaves de i18n (services.err.*, build.err.*, casa.err.*…), como na web.
// Sem rede, o supabase-js devolve uma mensagem de fetch: nesse caso mostra o aviso de ligação.

type Key = `${string}.${string}`;

export function errKey(e: unknown, fallback: Key = "services.err.generic"): Key {
  const msg = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : "";
  if (/^[a-z]+(\.[a-zA-Z]+)*\.err\.[\w.]+$/.test(msg)) return msg as Key;
  if (/network|fetch|abort|timeout/i.test(msg)) return "mobile.loadError";
  return fallback;
}
