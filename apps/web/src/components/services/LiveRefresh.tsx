"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Tempo real entre os dois lados de cada área (Supabase Realtime): quando uma das tabelas muda, a página
// volta a pedir os dados ao servidor (router.refresh), badges incluídos.
// O Realtime aplica o RLS: cada um só recebe as alterações das linhas que pode ver.
export const SERVICES_LIVE_TABLES = ["bookings", "service_quote_requests", "service_proposals"];
/** Construir: só as tabelas que mudam o que cada papel vê (menos subscrições por janela). */
export const BUILD_LIVE_TABLES: Record<"family" | "builder" | "mediator" | "inspector", string[]> = {
  family: ["quote_requests", "quotes", "family_messages", "family_tasks", "appointments", "project_stages", "change_orders"],
  builder: ["quote_requests", "quotes", "project_stages", "site_entries", "time_entries", "change_orders"],
  mediator: ["family_messages", "family_tasks", "appointments", "families", "inspections", "support_cases", "change_orders"],
  inspector: ["inspections", "project_stages", "change_orders"],
};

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
    let ch = supabase.channel(`live-${channel}`);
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
