import type { MessageKey } from "@easyhouse/i18n";
import { supabase } from "./supabase";

// Pedidos à API da web (EXPO_PUBLIC_API_URL): Stripe, push, assistente.
// O telemóvel muitas vezes não chega à API (rede da empresa, localhost, PC desligado): nesses casos
// devolve um erro com chave de i18n para o ecrã mostrar uma mensagem clara, em vez de rebentar ou ficar à espera.

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
export const API_TIMEOUT_MS = 10_000;

export type ApiError = "config" | "unreachable" | "http";

export const API_ERROR_MESSAGE: Record<ApiError, MessageKey> = {
  config: "mobile.api.config",
  unreachable: "mobile.api.unreachable",
  http: "mobile.api.http",
};

export const API_HOST = (() => {
  try {
    return new URL(API_URL).host;
  } catch {
    return "";
  }
})();

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError; status?: number };

/** POST/GET à API da web com o token da sessão; nunca lança exceções. */
export async function apiFetch<T>(path: string, init: { method?: "GET" | "POST"; body?: unknown } = {}): Promise<ApiResult<T>> {
  if (!API_HOST) return { ok: false, error: "config" };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    const res = await fetch(`${API_URL}${path}`, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: controller.signal,
    });
    if (!res.ok) return { ok: false, error: "http", status: res.status };
    return { ok: true, data: (await res.json()) as T };
  } catch {
    return { ok: false, error: "unreachable" };
  } finally {
    clearTimeout(timer);
  }
}
