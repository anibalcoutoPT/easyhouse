import "server-only";
import { cache } from "react";
import {
  DEFAULT_SIMULATOR, type BuildSolution, type QuoteLine, type SimulatorSettings, type StageStatus,
} from "@easyhouse/shared";
import { createClient } from "@/lib/supabase/server";
import { getMediatorPortfolio } from "./casa";

// Leituras de Construir com o cliente do utilizador: o RLS decide o que cada um vê
// (família: a sua; construtor: o seu perfil e os pedidos dirigidos a si; admin e Direção: tudo).

export interface Builder {
  id: string;
  code: string | null;
  trading_name: string;
  municipality: string;
  district: string;
  solutions: string[];
  price_min_m2_cents: number;
  price_max_m2_cents: number;
  hourly_rate_cents: number;
  next_start_date: string | null;
  ongoing_works: number;
  team_size: number;
  status: "pending" | "active" | "suspended";
  reliability_score: number;
  is_eco: boolean;
  is_certified_guaranteed: boolean;
  rating: number;
  reviews_count: number;
  response_rate_pct: number;
  profile_views: number;
  availability_updated_at: string;
}

export interface PortfolioWork {
  id: string;
  typology: string;
  area_m2: number;
  solution: string;
  year: number;
  final_price_m2_cents: number;
  planned_months: number;
  actual_months: number;
  energy_class: string | null;
}

export interface BuilderReview {
  id: string;
  author_label: string | null;
  /** Notas por critério (lista "Critérios de avaliação do construtor" no momento da avaliação). */
  scores: Record<string, number>;
  /** Média das notas (coluna gerada na BD). */
  stars: number;
  body: string | null;
  reply: string | null;
  created_at: string;
}

export interface BuilderProfile extends Builder {
  portfolio: PortfolioWork[];
  reviews: BuilderReview[];
}

export interface QuoteRequest {
  id: string;
  ref: string;
  family_id: string;
  builder_id: string;
  typology: string;
  area_m2: number;
  solution: string;
  district: string;
  budget_min_cents: number;
  budget_max_cents: number;
  status: "sent" | "quoted" | "accepted" | "declined";
  created_at: string;
  builder: Pick<Builder, "id" | "trading_name"> | null;
  quote: { id: string; weeks: number; valid_until: string; total_turnkey_cents: number; lines: QuoteLine[] } | null;
  reviewed: boolean;
}

export interface Family {
  id: string;
  name: string;
  municipality: string;
  district: string;
  stage: number;
  next_action: string | null;
  mediator: { id: string; name: string } | null;
}

export interface FamilyTask { id: string; title: string; owner: "family" | "mediator"; due_date: string | null; done: boolean }
export interface Appointment { id: string; starts_at: string; subject: string }
export interface FamilyDocument { id: string; type_key: string; status: "pending" | "sent" | "validated"; file_name: string | null }
export interface ProjectStage { id: string; ord: number; name_key: string; pct: number; status: StageStatus }
export interface Project {
  id: string;
  title: string;
  municipality: string;
  district: string;
  contract_value_cents: number;
  builder: Pick<Builder, "id" | "trading_name"> | null;
  stages: ProjectStage[];
}
export interface EcoOffer {
  id: string;
  ref: string;
  solution: string;
  typologies: string;
  price_m2_cents: number;
  level: "eco" | "eco_plus" | "eco_verified" | null;
  status: "pending" | "approved" | "rejected";
}
export interface BuilderDocument { id: string; type: string /* key da lista "Tipos de documento" */; classes: string | null; valid_until: string | null; verification_status: string }
export interface Chapter { key: string; share: number; sort: number }

const BUILDER_COLS =
  "id, code, trading_name, municipality, district, solutions, price_min_m2_cents, price_max_m2_cents, hourly_rate_cents, " +
  "next_start_date, ongoing_works, team_size, status, reliability_score, is_eco, is_certified_guaranteed, rating, reviews_count, " +
  "response_rate_pct, profile_views, availability_updated_at";

export const getBuildCatalog = cache(async () => {
  const supabase = await createClient();
  const [{ data: sol }, { data: ch }, { data: cfg }] = await Promise.all([
    supabase.from("build_solutions").select("key, price_m2_cents, months, energy_class, kwh_m2_year").order("sort"),
    supabase.from("quote_chapters").select("key, share, sort").order("sort"),
    supabase.from("settings").select("value").eq("key", "build_simulator").maybeSingle(),
  ]);
  const simulator = { ...DEFAULT_SIMULATOR, ...((cfg?.value ?? {}) as Partial<SimulatorSettings>) };
  return {
    solutions: (sol ?? []) as BuildSolution[],
    chapters: ((ch ?? []) as Chapter[]).map((c) => ({ ...c, share: Number(c.share) })),
    simulator,
  };
});

/** Construtores que o utilizador pode ver (família: os ativos). */
export async function listBuilders(): Promise<Builder[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("builders").select(BUILDER_COLS).eq("status", "active").order("reliability_score", { ascending: false });
  return ((data ?? []) as unknown as Builder[]).map((b) => ({ ...b, rating: Number(b.rating) }));
}

/** Perfis com portefólio e avaliações publicadas (perfilHTML). */
export async function listBuilderProfiles(): Promise<BuilderProfile[]> {
  const supabase = await createClient();
  const [builders, { data: works }, { data: reviews }] = await Promise.all([
    listBuilders(),
    supabase.from("portfolio_works").select("id, builder_id, typology, area_m2, solution, year, final_price_m2_cents, planned_months, actual_months, energy_class").order("year", { ascending: false }),
    supabase.from("builder_reviews").select("id, builder_id, author_label, scores, stars, body, reply, created_at").eq("status", "published").order("created_at", { ascending: false }),
  ]);
  return builders.map((b) => ({
    ...b,
    portfolio: ((works ?? []) as (PortfolioWork & { builder_id: string })[]).filter((w) => w.builder_id === b.id),
    reviews: ((reviews ?? []) as (BuilderReview & { builder_id: string })[]).filter((r) => r.builder_id === b.id),
  }));
}

/** Família do utilizador (com a mediadora). */
export const getMyFamily = cache(async (): Promise<Family | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data: m } = await supabase.from("family_members").select("family_id").eq("user_id", auth.user.id).maybeSingle();
  if (!m) return null;
  const [{ data: f }, { data: med }] = await Promise.all([
    supabase.from("families").select("id, name, municipality, district, stage, next_action").eq("id", m.family_id).maybeSingle(),
    supabase.rpc("family_mediator", { p_family_id: m.family_id }),
  ]);
  if (!f) return null;
  const mediator = (med ?? [])[0] ?? null;
  return { ...f, mediator } as Family;
});

/** Pedidos de orçamento (e orçamentos) visíveis: os da família ou os dirigidos ao construtor. */
export async function listQuoteRequests(filter: { builderId?: string } = {}): Promise<QuoteRequest[]> {
  const supabase = await createClient();
  let q = supabase
    .from("quote_requests")
    .select("id, ref, family_id, builder_id, typology, area_m2, solution, district, budget_min_cents, budget_max_cents, status, created_at, " +
      "builder:builders(id, trading_name), quote:quotes(id, weeks, valid_until, total_turnkey_cents, lines:quote_lines(chapter_key, state, amount_cents))")
    .order("created_at", { ascending: false });
  if (filter.builderId) q = q.eq("builder_id", filter.builderId);
  const [{ data }, { data: reviews }] = await Promise.all([q, supabase.from("builder_reviews").select("quote_request_id").not("quote_request_id", "is", null)]);
  const reviewed = new Set((reviews ?? []).map((r) => r.quote_request_id));
  const one = <X,>(x: X | X[] | null): X | null => (Array.isArray(x) ? x[0] ?? null : x);
  return ((data ?? []) as unknown as (Omit<QuoteRequest, "reviewed" | "builder" | "quote"> & { builder: unknown; quote: unknown })[]).map((r) => ({
    ...r,
    builder: one(r.builder as QuoteRequest["builder"] | QuoteRequest["builder"][]),
    quote: one(r.quote as QuoteRequest["quote"] | QuoteRequest["quote"][]),
    reviewed: reviewed.has(r.id),
  }));
}

/** Intervalo de €/m² dos construtores ativos num distrito (análise rápida). */
export async function districtPriceRange(district: string): Promise<{ minCents: number; maxCents: number } | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("builders").select("price_min_m2_cents, price_max_m2_cents").eq("status", "active").eq("district", district);
  if (!data?.length) return null;
  return { minCents: Math.min(...data.map((b) => b.price_min_m2_cents)), maxCents: Math.max(...data.map((b) => b.price_max_m2_cents)) };
}

export async function getFamilyHome(familyId: string) {
  const supabase = await createClient();
  const [{ data: tasks }, { data: appts }, { data: project }, { count: unread }] = await Promise.all([
    supabase.from("family_tasks").select("id, title, owner, due_date, done").eq("family_id", familyId).order("done").order("due_date"),
    supabase.from("appointments").select("id, starts_at, subject").eq("family_id", familyId).gte("starts_at", new Date().toISOString()).order("starts_at"),
    supabase.from("projects").select("id, title, municipality, district, contract_value_cents, builder:builders(id, trading_name), stages:project_stages(id, ord, name_key, pct, status)")
      .eq("family_id", familyId).order("created_at").limit(1).maybeSingle(),
    supabase.from("family_messages").select("id", { count: "exact", head: true }).eq("family_id", familyId).eq("author_role", "mediator").is("read_by_family_at", null),
  ]);
  let p: Project | null = null;
  if (project) {
    const raw = project as unknown as Project & { builder: Project["builder"] | Project["builder"][] };
    p = {
      ...raw,
      builder: Array.isArray(raw.builder) ? raw.builder[0] ?? null : raw.builder,
      stages: [...raw.stages].sort((a, b) => a.ord - b.ord),
    };
  }
  return {
    tasks: (tasks ?? []) as FamilyTask[],
    appointments: (appts ?? []) as Appointment[],
    project: p,
    unreadMessages: unread ?? 0,
  };
}

export async function listFamilyDocuments(familyId: string): Promise<FamilyDocument[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("family_documents").select("id, type_key, status, file_name").eq("family_id", familyId).order("sort");
  return (data ?? []) as FamilyDocument[];
}

/** Construtor do utilizador (perfil completo, mesmo se em verificação). */
export const getMyBuilder = cache(async (): Promise<Builder | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data: m } = await supabase.from("builder_members").select("builder_id").eq("user_id", auth.user.id).maybeSingle();
  if (!m) return null;
  const { data } = await supabase.from("builders").select(BUILDER_COLS).eq("id", m.builder_id).maybeSingle();
  return data ? ({ ...(data as unknown as Builder), rating: Number((data as unknown as Builder).rating) }) : null;
});

export async function getBuilderDashboard(builderId: string) {
  const supabase = await createClient();
  const [{ data: docs }, { data: project }, { count: newRequests }] = await Promise.all([
    supabase.from("builder_documents").select("id, type, classes, valid_until, verification_status").eq("builder_id", builderId).order("type"),
    supabase.from("projects").select("id, title, municipality, district, contract_value_cents, builder:builders(id, trading_name), stages:project_stages(id, ord, name_key, pct, status)")
      .eq("builder_id", builderId).order("created_at").limit(1).maybeSingle(),
    supabase.from("quote_requests").select("id", { count: "exact", head: true }).eq("builder_id", builderId).eq("status", "sent"),
  ]);
  let p: Project | null = null;
  if (project) {
    const raw = project as unknown as Project & { builder: Project["builder"] | Project["builder"][] };
    p = { ...raw, builder: Array.isArray(raw.builder) ? raw.builder[0] ?? null : raw.builder, stages: [...raw.stages].sort((a, b) => a.ord - b.ord) };
  }
  return { documents: (docs ?? []) as BuilderDocument[], project: p, newRequests: newRequests ?? 0 };
}

export async function listMyEcoOffers(builderId: string): Promise<EcoOffer[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("eco_offers").select("id, ref, solution, typologies, price_m2_cents, level, status").eq("builder_id", builderId).order("created_at");
  return (data ?? []) as EcoOffer[];
}

/** Contadores dos separadores de Construir (cnt do protótipo). */
export async function buildCounts(role: "family" | "builder" | "mediator" | "inspector"): Promise<Record<string, number>> {
  const supabase = await createClient();
  if (role === "mediator") {
    // Mensagens por ler e famílias com alerta (carteira).
    const fams = await getMediatorPortfolio();
    return {
      familias: fams.filter((f) => f.alert || f.alert_key).length,
      mensagens: fams.reduce((a, f) => a + f.unread, 0),
    };
  }
  if (role === "inspector") {
    const { data: auth } = await supabase.auth.getUser();
    const { count } = await supabase.from("inspections").select("id", { count: "exact", head: true })
      .eq("status", "requested").eq("inspector_id", auth.user?.id ?? "");
    return { vistorias: count ?? 0 };
  }
  if (role === "family") {
    const fam = await getMyFamily();
    if (!fam) return {};
    const [{ count: quoted }, { count: tasks }] = await Promise.all([
      supabase.from("quote_requests").select("id", { count: "exact", head: true }).eq("family_id", fam.id).eq("status", "quoted"),
      supabase.from("family_tasks").select("id", { count: "exact", head: true }).eq("family_id", fam.id).eq("owner", "family").eq("done", false),
    ]);
    const { unreadMessages } = await getFamilyHome(fam.id);
    return { orcamentos: quoted ?? 0, inicio: tasks ?? 0, mediadora: unreadMessages };
  }
  const b = await getMyBuilder();
  if (!b) return {};
  const { count } = await supabase.from("quote_requests").select("id", { count: "exact", head: true }).eq("builder_id", b.id).eq("status", "sent");
  return { pedidos: count ?? 0 };
}
