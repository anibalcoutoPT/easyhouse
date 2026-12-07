"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Tempo real entre cliente e profissional (Supabase Realtime): quando uma marcação, pedido de orçamento
// ou proposta muda, a página volta a pedir os dados ao servidor (router.refresh), badges incluídos.
// O Realtime aplica o RLS: cada um só recebe as alterações das linhas que pode ver.
const TABLES = ["bookings", "service_quote_requests", "service_proposals"] as const;

export function LiveRefresh({ channel }: { channel: string }) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const supabase = createClient();
    const refresh = () => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => router.refresh(), 150);
    };
    let ch = supabase.channel(`services-${channel}`);
    for (const table of TABLES) {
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
  }, [channel, router]);

  return null;
}
