"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { SERVICES_LIVE_TABLES } from "@/lib/live-tables";

// Tempo real entre os dois lados de cada área (Supabase Realtime): quando uma das tabelas muda, a página
// volta a pedir os dados ao servidor (router.refresh), badges incluídos.
// O Realtime aplica o RLS: cada um só recebe as alterações das linhas que pode ver.
// As listas de tabelas de cada papel estão em lib/live-tables.ts.

export function LiveRefresh({ channel, tables = SERVICES_LIVE_TABLES }: { channel: string; tables?: string[] }) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const key = tables.join(",");

  useEffect(() => {
    const supabase = createClient();
    const refresh = () => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => router.refresh(), 150);
    };
    // Nome único por montagem: o realtime-js devolve o canal que já existe com o mesmo nome; ao voltar a montar
    // (navegação, Strict Mode, Fast Refresh) esse canal antigo está a ser removido e as alterações deixavam de chegar.
    let ch = supabase.channel(`live-${channel}-${Math.random().toString(36).slice(2)}`);
    for (const table of key.split(",")) {
      ch = ch.on("postgres_changes", { event: "*", schema: "public", table }, refresh);
    }
    // O token do utilizador tem de chegar ao Realtime antes de subscrever (RLS).
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) supabase.realtime.setAuth(data.session.access_token);
      ch.subscribe();
    });
    return () => {
      clearTimeout(timer.current);
      void supabase.removeChannel(ch);
    };
  }, [channel, router, key]);

  return null;
}
