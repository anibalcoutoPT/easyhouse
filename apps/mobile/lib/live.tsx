import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useFocusEffect } from "expo-router";
import type { MessageKey } from "@easyhouse/i18n";
import { supabase } from "./supabase";

// Tempo real (como LiveRefresh na web): o layout de cada papel subscreve as tabelas que mudam o que esse papel vê
// (Supabase Realtime, com o RLS a filtrar). Cada alteração incrementa `version`; os ecrãs que usam useLoad()
// voltam a ler os dados. Também releem ao voltar ao ecrã e com "puxar para atualizar".

export const SERVICES_LIVE_TABLES = ["bookings", "service_quote_requests", "service_proposals"];
export const WORK_LIVE_TABLES = ["job_responses", "job_offers"];
export const BUILD_LIVE_TABLES: Record<"family" | "builder" | "mediator" | "inspector" | "site_worker", string[]> = {
  family: ["quote_requests", "quotes", "family_messages", "family_tasks", "appointments", "project_stages", "change_orders", "notifications"],
  builder: ["quote_requests", "quotes", "project_stages", "site_entries", "change_orders", "time_entries", "notifications", "builder_subscriptions"],
  site_worker: ["site_entries", "time_entries"],
  mediator: ["family_messages", "family_tasks", "appointments", "families", "inspections", "support_cases", "change_orders", "notifications"],
  inspector: ["inspections", "project_stages"],
};

const LiveContext = createContext<{ version: number; bump: () => void }>({ version: 0, bump: () => {} });

export function LiveProvider({ channel, tables, children }: { channel: string | null; tables: string[]; children: ReactNode }) {
  const [version, setVersion] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const key = tables.join(",");

  const bump = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setVersion((v) => v + 1), 150);
  }, []);

  useEffect(() => {
    if (!channel || !key) return;
    // Nome único por montagem: o realtime-js devolve o canal que já existe com o mesmo nome; ao voltar a montar
    // (navegação, Strict Mode, Fast Refresh) esse canal antigo está a ser removido e as alterações deixavam de chegar.
    let ch = supabase.channel(`live-${channel}-${Math.random().toString(36).slice(2)}`);
    for (const table of key.split(",")) {
      ch = ch.on("postgres_changes", { event: "*", schema: "public", table }, bump);
    }
    ch.subscribe();
    return () => {
      clearTimeout(timer.current);
      supabase.removeChannel(ch);
    };
  }, [channel, key, bump]);

  return <LiveContext.Provider value={{ version, bump }}>{children}</LiveContext.Provider>;
}

export const useLive = () => useContext(LiveContext);

/**
 * Lê dados com fn() e volta a ler quando: muda `deps`, chega uma alteração em tempo real, o ecrã volta a ter foco,
 * ou reload() (puxar para atualizar / depois de uma ação). Sem rede, devolve uma chave de erro para o ecrã mostrar.
 */
export function useLoad<T>(fn: () => Promise<T>, deps: readonly unknown[] = []) {
  const { version } = useLive();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tick, setTick] = useState(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const first = useRef(true);

  useEffect(() => {
    let alive = true;
    fnRef.current()
      .then((d) => {
        if (!alive) return;
        setData(d);
        setError(null);
      })
      .catch(() => alive && setError("mobile.loadError"))
      .finally(() => {
        if (!alive) return;
        setLoading(false);
        setRefreshing(false);
      });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, tick, ...deps]);

  // Ao voltar a este separador, relê (sem mostrar o indicador de carregamento).
  useFocusEffect(useCallback(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setTick((n) => n + 1);
  }, []));

  const reload = useCallback(() => setTick((n) => n + 1), []);
  const refresh = useCallback(() => {
    setRefreshing(true);
    setTick((n) => n + 1);
  }, []);

  return { data, error, loading: loading && data === null, refreshing, reload, refresh, setData };
}
