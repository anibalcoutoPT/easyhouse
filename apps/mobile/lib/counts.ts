import type { Area, Role } from "@easyhouse/shared";
import { supabase } from "./supabase";
import { currentUser } from "./data/me";
import { buildCounts } from "./data/build";
import { getMyProfessional, listClientQuoteRequests, listOpenQuoteRequestsForMe } from "./data/services";

// Contadores dos separadores (cnt do protótipo), os mesmos da web (servicesCounts / buildCounts).

async function servicesCounts(role: "client" | "professional"): Promise<Record<string, number>> {
  const me = await currentUser();
  if (!me) return {};
  if (role === "client") {
    const [bk, quotes, maint] = await Promise.all([
      supabase.from("bookings").select("id", { count: "exact", head: true }).eq("client_id", me.id).in("status", ["done", "paid"]),
      listClientQuoteRequests(),
      supabase.from("maintenance_items").select("id", { count: "exact", head: true }).eq("user_id", me.id).eq("status", "to_schedule"),
    ]);
    return {
      servicos: bk.count ?? 0,
      orcamentos: quotes.filter((q) => q.status === "open" && q.proposals.length > 0).length,
      manutencao: maint.count ?? 0,
    };
  }
  const pro = await getMyProfessional();
  if (!pro) return {};
  const [requested, agenda, quotes] = await Promise.all([
    supabase.from("bookings").select("id", { count: "exact", head: true }).eq("professional_id", pro.id).eq("status", "requested"),
    supabase.from("bookings").select("id", { count: "exact", head: true }).eq("professional_id", pro.id).in("status", ["confirmed", "on_the_way"]),
    listOpenQuoteRequestsForMe(),
  ]);
  return { pedidos: (requested.count ?? 0) + quotes.length, agenda: agenda.count ?? 0 };
}

export async function countsFor(area: Area, role: Role | null): Promise<Record<string, number>> {
  if (area === "services" && (role === "client" || role === "professional")) return servicesCounts(role);
  if (area === "build" && (role === "family" || role === "builder" || role === "mediator" || role === "inspector")) return buildCounts(role);
  return {};
}
