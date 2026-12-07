import { REQUEST_TIMEOUT_MS, SUPABASE_CONFIGURED, supabase } from "./supabase";
import { authLog } from "./authLog";

export type SignInResult = "ok" | "invalid" | "timeout" | "network" | "config";

const TIMEOUT = Symbol("timeout");

/**
 * Login com email e palavra-passe, com registo de cada passo e tempo limite de 15 s.
 * O limite cobre o pedido, o lock do auth e a gravação da sessão: se algo ficar pendurado, devolve "timeout".
 */
export async function signIn(email: string, password: string): Promise<SignInResult> {
  if (!SUPABASE_CONFIGURED) {
    authLog("signIn:config", "Supabase sem URL ou chave");
    return "config";
  }
  const started = Date.now();
  authLog("signIn:request", { email: email.replace(/^(.).*(@.*)$/, "$1…$2") });

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<typeof TIMEOUT>((resolve) => { timer = setTimeout(() => resolve(TIMEOUT), REQUEST_TIMEOUT_MS); });

  try {
    const res = await Promise.race([supabase.auth.signInWithPassword({ email, password }), timeout]);
    if (res === TIMEOUT) {
      authLog("signIn:timeout", { ms: Date.now() - started });
      return "timeout";
    }
    const { data, error } = res;
    authLog("signIn:response", { ms: Date.now() - started, ok: !error, status: error?.status ?? 200, user: data.user?.id ?? null });
    if (error) {
      authLog("signIn:error", { name: error.name, status: error.status ?? null, code: error.code ?? null, message: error.message });
      // 400 = credenciais inválidas; sem status = falha de rede (pedido abortado ou servidor inalcançável)
      if (error.status && error.status >= 400 && error.status < 500) return "invalid";
      return error.name === "AuthRetryableFetchError" || !error.status ? "network" : "invalid";
    }

    // Confirma que a sessão ficou gravada (lida do AsyncStorage pelo cliente)
    const saved = await Promise.race([supabase.auth.getSession(), timeout]);
    if (saved === TIMEOUT) {
      authLog("session:timeout", "a gravação/leitura da sessão não respondeu");
      return "timeout";
    }
    authLog("session:saved", { ok: Boolean(saved.data.session), expiresAt: saved.data.session?.expires_at ?? null });
    return "ok";
  } catch (e) {
    authLog("signIn:exception", e instanceof Error ? `${e.name}: ${e.message}` : String(e));
    return "network";
  } finally {
    clearTimeout(timer);
  }
}
