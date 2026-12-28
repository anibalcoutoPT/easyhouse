import "server-only";
import { cache } from "react";
import { DEFAULT_FEES, type BookingKind, type BookingStatus, type FeeSettings } from "@easyhouse/shared";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";

// Leituras de Serviços com o cliente do utilizador: o RLS decide o que cada um vê.

export interface Professional {
  id: string;
  name: string;
  category_key: string;
  municipality: string;
  district: string;
  hourly_rate_cents: number;
  callout_cents: number;
  response_minutes: number | null;
  accepts_emergencies: boolean;
  price_factor: number;
  rating: number;
  jobs_count: number;
  status: "pending" | "active" | "suspended";
}

export interface Offer { service_key: string; price_cents: number }
export interface Slot { id: string; starts_at: string }
export interface Review { id: string; author_label: string | null; scores: Record<string, number>; stars: number; body: string; reply: string | null; created_at: string }

/** Profissional com o que o cartão e o perfil (pcard / proHTML) mostram. */
export interface ProfessionalCard extends Professional {
  offers: Offer[];
  slots: Slot[];
  reviews: Review[];
  availableToday: boolean;
}

export interface Booking {
  id: string;
  client_id: string;
  client_name: string;
  professional_id: string;
  kind: BookingKind;
  service_key: string | null;
  urgency_key: string | null;
  title: string | null;
  schedule_note: string | null;
  slot_starts_at: string | null;
  description: string;
  price_cents: number;
  callout_cents: number;
  service_fee_cents: number;
  commission_cents: number | null;
  payout_cents: number | null;
  status: BookingStatus;
  paid_at: string | null;
  guarantee_until: string | null;
  created_at: string;
  status_changed_at: string;
  professional?: Pick<Professional, "id" | "name" | "response_minutes"> | null;
  reviewed?: boolean;
}

/** Categorias, divisões, problemas e urgências de Serviços (tabelas espelho das listas; só itens ativos). */
export interface ServicesCatalog {
  categories: string[];
  rooms: string[];
  problems: { key: string; room_key: string; category_key: string }[];
  urgencies: { key: string; category_key: string }[];
}

const PRO_COLS =
  "id, name, category_key, municipality, district, hourly_rate_cents, callout_cents, response_minutes, accepts_emergencies, price_factor, rating, jobs_count, status";
const BOOKING_COLS =
  "id, client_id, client_name, professional_id, kind, service_key, urgency_key, title, schedule_note, slot_starts_at, description, price_cents, callout_cents, service_fee_cents, commission_cents, payout_cents, status, paid_at, guarantee_until, created_at, status_changed_at";

export const getServicesCatalog = cache(async (): Promise<ServicesCatalog> => {
  const supabase = await createClient();
  const [cats, rooms, problems, urg] = await Promise.all([
    supabase.from("service_categories").select("key").eq("active", true).order("sort"),
    supabase.from("rooms").select("key").order("sort"),
    supabase.from("room_problems").select("key, room_key, category_key").eq("active", true).order("sort"),
    supabase.from("urgency_types").select("key, category_key").eq("active", true).order("sort"),
  ]);
  return {
    categories: (cats.data ?? []).map((c) => c.key as string),
    rooms: (rooms.data ?? []).map((r) => r.key as string),
    problems: (problems.data ?? []) as ServicesCatalog["problems"],
    urgencies: (urg.data ?? []) as ServicesCatalog["urgencies"],
  };
});

/** Taxas do modelo de negócio (tabela settings, editável pela Direção). */
export const getFees = cache(async (): Promise<FeeSettings> => {
  const supabase = await createClient();
  const { data } = await supabase.from("settings").select("value").eq("key", "fees").maybeSingle();
  return { ...DEFAULT_FEES, ...((data?.value as Partial<FeeSettings>) ?? {}) };
});

const todayInLisbon = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Lisbon" });

/** Profissionais visíveis (o RLS limita: cliente → ativos; profissional → o seu) com preços, vagas e avaliações. */
export async function listProfessionalCards(filter?: { ids?: string[] }): Promise<ProfessionalCard[]> {
  const supabase = await createClient();
  let q = supabase.from("professionals").select(PRO_COLS).order("rating", { ascending: false });
  if (filter?.ids) q = q.in("id", filter.ids);
  const { data: pros } = await q;
  const list = (pros ?? []) as Professional[];
  if (!list.length) return [];
  const ids = list.map((p) => p.id);

  const [offers, slots, reviews] = await Promise.all([
    supabase.from("service_offers").select("professional_id, service_key, price_cents").in("professional_id", ids).order("service_key"),
    supabase
      .from("availability_slots")
      .select("id, professional_id, starts_at")
      .in("professional_id", ids)
      .eq("is_booked", false)
      .gt("starts_at", new Date().toISOString())
      .order("starts_at")
      .limit(1000),
    supabase
      .from("service_reviews")
      .select("id, professional_id, author_label, scores, stars, body, reply, created_at")
      .in("professional_id", ids)
      .eq("status", "published")
      .order("created_at", { ascending: false }),
  ]);

  const today = todayInLisbon();
  return list.map((p) => {
    const mySlots = (slots.data ?? []).filter((s) => s.professional_id === p.id).slice(0, 4) as (Slot & { professional_id: string })[];
    return {
      ...p,
      rating: Number(p.rating),
      price_factor: Number(p.price_factor),
      offers: (offers.data ?? []).filter((o) => o.professional_id === p.id).map((o) => ({ service_key: o.service_key, price_cents: o.price_cents })),
      slots: mySlots.map((s) => ({ id: s.id, starts_at: s.starts_at })),
      reviews: ((reviews.data ?? []) as (Review & { professional_id: string })[]).filter((r) => r.professional_id === p.id).slice(0, 5),
      availableToday:
        p.accepts_emergencies &&
        mySlots.some((s) => new Date(s.starts_at).toLocaleDateString("en-CA", { timeZone: "Europe/Lisbon" }) === today),
    };
  });
}

/** Marcações do cliente (Os meus serviços), mais recentes primeiro. */
export async function listClientBookings(): Promise<Booking[]> {
  const me = await getAccess();
  if (!me) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("bookings")
    .select(`${BOOKING_COLS}, professional:professionals(id, name, response_minutes)`)
    .eq("client_id", me.userId)
    .order("created_at", { ascending: false });
  return (data ?? []) as unknown as Booking[];
}

/** O profissional do utilizador autenticado (ligação professional_members). */
export const getMyProfessional = cache(async (): Promise<ProfessionalCard | null> => {
  const me = await getAccess();
  if (!me) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("professional_members").select("professional_id").eq("user_id", me.userId).maybeSingle();
  if (!data) return null;
  const [card] = await listProfessionalCards({ ids: [data.professional_id as string] });
  return card ?? null;
});

/** Marcações do profissional com estes estados. */
export async function listProfessionalBookings(statuses: BookingStatus[], order: "slot" | "paid" = "slot"): Promise<Booking[]> {
  const pro = await getMyProfessional();
  if (!pro) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("bookings")
    .select(BOOKING_COLS)
    .eq("professional_id", pro.id)
    .in("status", statuses)
    .order(order === "slot" ? "slot_starts_at" : "paid_at", { ascending: order === "slot", nullsFirst: false });
  return (data ?? []) as Booking[];
}

export interface QuoteRequest {
  id: string;
  title: string;
  category_key: string;
  description: string;
  status: "open" | "awarded";
  created_at: string;
  targets: { professional_id: string }[];
  proposals: { id: string; professional_id: string; amount_cents: number; duration: string; includes: string; chosen: boolean }[];
}

const QUOTE_COLS =
  "id, title, category_key, description, status, created_at, targets:service_quote_request_targets(professional_id), proposals:service_proposals(id, professional_id, amount_cents, duration, includes, chosen)";

export async function listClientQuoteRequests(): Promise<QuoteRequest[]> {
  const me = await getAccess();
  if (!me) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("service_quote_requests")
    .select(QUOTE_COLS)
    .eq("client_id", me.userId)
    .order("created_at", { ascending: false });
  return (data ?? []) as unknown as QuoteRequest[];
}

/** Pedidos de orçamento em aberto dirigidos ao profissional e ainda sem proposta sua. */
export async function listOpenQuoteRequestsForMe(): Promise<QuoteRequest[]> {
  const pro = await getMyProfessional();
  if (!pro) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("service_quote_requests")
    .select(QUOTE_COLS)
    .eq("status", "open")
    .order("created_at", { ascending: false });
  return ((data ?? []) as unknown as QuoteRequest[]).filter(
    (r) => r.targets.some((t) => t.professional_id === pro.id) && !r.proposals.some((x) => x.professional_id === pro.id),
  );
}

export interface MaintenanceItem {
  id: string;
  title_key: string;
  category_key: string;
  due_month: string;
  status: "reminder" | "to_schedule" | "booked" | "done";
}

export async function listMaintenance(): Promise<MaintenanceItem[]> {
  const me = await getAccess();
  if (!me) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("maintenance_items")
    .select("id, title_key, category_key, due_month, status")
    .eq("user_id", me.userId)
    .order("due_month");
  return (data ?? []) as MaintenanceItem[];
}

/** Ids das marcações já avaliadas (para o botão Avaliar / etiqueta Avaliado). */
export async function reviewedBookingIds(bookingIds: string[]): Promise<Set<string>> {
  if (!bookingIds.length) return new Set();
  const supabase = await createClient();
  const { data } = await supabase.from("service_reviews").select("booking_id").in("booking_id", bookingIds);
  return new Set((data ?? []).map((r) => r.booking_id as string));
}

/** Contadores da barra lateral (função cnt do protótipo). */
export async function servicesCounts(role: "client" | "professional"): Promise<Record<string, number>> {
  const me = await getAccess();
  if (!me) return {};
  const supabase = await createClient();
  if (role === "client") {
    const [bk, quotes, maint] = await Promise.all([
      supabase.from("bookings").select("id", { count: "exact", head: true }).eq("client_id", me.userId).in("status", ["done", "paid"]),
      listClientQuoteRequests(),
      supabase.from("maintenance_items").select("id", { count: "exact", head: true }).eq("user_id", me.userId).eq("status", "to_schedule"),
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
