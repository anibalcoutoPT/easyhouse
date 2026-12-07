import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, type SupportedStorage } from "@supabase/supabase-js";
import { AppState, type AppStateStatus } from "react-native";
import { authLog } from "./authLog";

// Cliente Supabase na app (configuração recomendada pela Supabase para Expo / React Native):
// sessão em AsyncStorage, renovação automática só com a app em primeiro plano e sem leitura do URL.
// Sem a opção "lock": no supabase-js 2.120 está descontinuada (o cliente coordena as renovações sem lock).
// Só a chave "anon"/publishable: toda a segurança está no RLS da base de dados.

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** Tempo máximo de qualquer pedido ao Supabase: sem resposta, falha em vez de ficar pendurado. */
export const REQUEST_TIMEOUT_MS = 15_000;

/** Anfitrião do Supabase configurado (aparece nas mensagens de erro para se perceber a que servidor a app tenta ligar). */
export const SUPABASE_HOST = (() => {
  try {
    return new URL(url).host;
  } catch {
    return "";
  }
})();

export const SUPABASE_CONFIGURED = Boolean(SUPABASE_HOST && anonKey);

/** Endereços que um telemóvel fora da rede do computador não alcança (localhost, 10.x, 172.16–31.x, 192.168.x). */
export const SUPABASE_IS_PRIVATE = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(SUPABASE_HOST);

authLog("config", { host: SUPABASE_HOST || "(em falta)", hasKey: Boolean(anonKey), privateNetwork: SUPABASE_IS_PRIVATE });
if (!SUPABASE_CONFIGURED) authLog("config:error", "EXPO_PUBLIC_SUPABASE_URL ou EXPO_PUBLIC_SUPABASE_ANON_KEY em falta em apps/mobile/.env.local");
if (SUPABASE_IS_PRIVATE) authLog("config:warn", `O Supabase aponta para a rede local (${SUPABASE_HOST}); um telemóvel fora dessa rede não chega lá.`);

/** fetch com tempo limite: aborta ao fim de REQUEST_TIMEOUT_MS (o fetch do React Native não tem limite próprio). */
const fetchWithTimeout: typeof fetch = (input, init) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const outer = init?.signal;
  if (outer) {
    if (outer.aborted) controller.abort();
    else outer.addEventListener("abort", () => controller.abort(), { once: true });
  }
  return fetch(input, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer));
};

/** AsyncStorage com registo das operações (só as chaves, nunca os valores: têm tokens). */
const storage: SupportedStorage = {
  getItem: async (key) => {
    const value = await AsyncStorage.getItem(key);
    authLog("storage:get", { key, found: value !== null });
    return value;
  },
  setItem: async (key, value) => {
    await AsyncStorage.setItem(key, value);
    authLog("storage:set", { key });
  },
  removeItem: async (key) => {
    await AsyncStorage.removeItem(key);
    authLog("storage:remove", { key });
  },
};

export const supabase = createClient(url || "http://invalid.local", anonKey || "missing", {
  auth: {
    storage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  global: { fetch: fetchWithTimeout },
});

supabase.auth.onAuthStateChange((event, session) => {
  authLog("onAuthStateChange", { event, user: session?.user.id ?? null });
});

// Renova a sessão só com a app em primeiro plano (recomendação da Supabase para React Native).
const onAppState = (state: AppStateStatus) => {
  if (state === "active") supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
};
AppState.addEventListener("change", onAppState);
if (AppState.currentState === "active") supabase.auth.startAutoRefresh();
