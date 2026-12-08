import "server-only";
import { DEFAULT_BUILD_REVENUE, DEFAULT_SIMULATOR, type BuildRevenueHypotheses, type FeeSettings } from "@easyhouse/shared";
import { createClient } from "@/lib/supabase/server";
import { getFees } from "@/lib/services/data";
import { getBuildRevenueByProject } from "@/lib/build/casa";

// Leituras do backoffice de Construir (V.casa_admin_*). Sempre com a sessão de quem vê: o RLS só devolve
// o que o papel permite (admin de Construir e Direção: construtores pendentes, ofertas, casos, denúncias).

export interface BuilderDoc { type: "licence" | "insurance" | "id"; number: string | null; classes: string | null; valid_until: string | null }

export interface PendingBuilder {
  id: string;
  trading_name: string;
  nif: string | null;
  municipality: string;
  district: string;
  solutions: string[];
  verification_requested_at: string;
  docs: BuilderDoc[];
}

/** Fila de Verificação: construtores à espera, os mais antigos primeiro (SLA de 3 dias úteis). */
export async function listPendingBuilders(): Promise<PendingBuilder[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("builders")
    .select("id, trading_name, nif, municipality, district, solutions, verification_requested_at, docs:builder_documents(type, number, classes, valid_until)")
    .eq("status", "pending")
    .order("verification_requested_at");
  return (data ?? []) as unknown as PendingBuilder[];
}

export interface PendingEcoOffer {
  id: string;
  ref: string;
  builder: string;
  solution: string;
  typologies: string;
  price_m2_cents: number;
  has_precert: boolean;
  created_at: string;
}

/** Validação ECO: ofertas por validar (SLA de 5 dias úteis). */
export async function listPendingEcoOffers(): Promise<PendingEcoOffer[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("eco_offers")
    .select("id, ref, solution, typologies, price_m2_cents, has_precert, created_at, builder:builders(trading_name)")
    .eq("status", "pending")
    .order("created_at");
  return (data ?? []).map(({ builder, ...o }) => ({
    ...o,
    builder: (builder as unknown as { trading_name: string } | null)?.trading_name ?? "",
  }));
}

export type CaseOrigin = "ai" | "sos" | "contact" | "access";

export interface AdminSupportCase {
  id: string;
  ref: string;
  origin: CaseOrigin;
  who: string;
  body: string;
  status: "open" | "resolved";
  due_at: string | null;
  created_at: string;
}

/** Casos de apoio de Construir: abertos primeiro, depois os resolvidos mais recentes. */
export async function listBuildSupportCases(): Promise<AdminSupportCase[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("support_cases")
    .select("id, ref, origin, user_id, body, status, contact_due_at, resolution_due_at, created_at, family:families(name)")
    .eq("area", "build")
    .order("status")
    .order("created_at", { ascending: false });
  const rows = data ?? [];
  const ids = [...new Set(rows.map((r) => r.user_id).filter(Boolean) as string[])];
  const { data: profiles } = ids.length ? await supabase.from("profiles").select("id, name").in("id", ids) : { data: [] };
  const names = new Map((profiles ?? []).map((p) => [p.id, p.name]));
  return rows.map((r) => {
    const family = r.family as unknown as { name: string } | null;
    return {
      id: r.id,
      ref: r.ref,
      origin: r.origin as CaseOrigin,
      who: shortName((r.user_id && names.get(r.user_id)) || family?.name || ""),
      body: r.body,
      status: r.status as AdminSupportCase["status"],
      due_at: r.status === "open" ? r.contact_due_at ?? r.resolution_due_at : null,
      created_at: r.created_at,
    };
  });
}

export interface AdminReviewReport {
  id: string;
  ref: string;
  reason: string;
  status: "open" | "kept" | "removed";
  created_at: string;
  builder: string;
  stars: number;
  body: string | null;
  author: string | null;
}

/** Moderação: denúncias abertas primeiro (decididas em 48 h). */
export async function listReviewReports(): Promise<AdminReviewReport[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("review_reports")
    .select("id, ref, reason, status, created_at, review:builder_reviews(quality, schedule, price, communication, body, author_label, builder:builders(trading_name))")
    .order("status")
    .order("created_at", { ascending: false });
  return (data ?? []).map((r) => {
    const v = r.review as unknown as {
      quality: number; schedule: number; price: number; communication: number;
      body: string | null; author_label: string | null; builder: { trading_name: string } | null;
    } | null;
    return {
      id: r.id, ref: r.ref, reason: r.reason, status: r.status as AdminReviewReport["status"], created_at: r.created_at,
      builder: v?.builder?.trading_name ?? "",
      stars: v ? Math.round((v.quality + v.schedule + v.price + v.communication) / 4) : 0,
      body: v?.body ?? null,
      author: v?.author_label ?? null,
    };
  });
}

/** "Carla Mendes" → "Carla M." (dados pessoais resumidos no backoffice, como no protótipo). */
function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1]![0]}.` : name;
}

export interface BuildMetrics {
  verified: number;
  eco: number;
  families: number;
  openCases: number;
  byDistrict: { district: string; count: number }[];
}

/** Métricas Construir: KPI e construtores verificados por distrito (os do simulador, mais os que tiverem construtores). */
export async function getBuildMetrics(): Promise<BuildMetrics> {
  const supabase = await createClient();
  const [{ data: active }, { count: families }, { count: openCases }] = await Promise.all([
    supabase.from("builders").select("district, is_eco").eq("status", "active"),
    supabase.from("families").select("id", { count: "exact", head: true }),
    supabase.from("support_cases").select("id", { count: "exact", head: true }).eq("area", "build").eq("status", "open"),
  ]);
  const list = active ?? [];
  const districts = [...new Set([...Object.keys(DEFAULT_SIMULATOR.regions), ...list.map((b) => b.district)])];
  return {
    verified: list.length,
    eco: list.filter((b) => b.is_eco).length,
    families: families ?? 0,
    openCases: openCases ?? 0,
    byDistrict: districts.map((d) => ({ district: d, count: list.filter((b) => b.district === d).length })),
  };
}

/** Contadores dos separadores do backoffice de Construir (cnt do protótipo). */
export async function buildAdminCounts(): Promise<Record<string, number>> {
  const supabase = await createClient();
  const head = { count: "exact" as const, head: true };
  const [b, e, c, d, w] = await Promise.all([
    supabase.from("builders").select("id", head).eq("status", "pending"),
    supabase.from("eco_offers").select("id", head).eq("status", "pending"),
    supabase.from("support_cases").select("id", head).eq("area", "build").eq("status", "open"),
    supabase.from("review_reports").select("id", head).eq("status", "open"),
    supabase.rpc("admin_works_health"),
  ]);
  const red = ((w.data ?? []) as { light: string }[]).filter((x) => x.light === "red").length;
  return { verificacao: b.count ?? 0, eco: e.count ?? 0, casos: c.count ?? 0, moderacao: d.count ?? 0, obras: red };
}

export interface MediatorRevenue {
  id: string | null;
  name: string;
  works: number;
  contractCents: number;
  billedCents: number;
}

export interface BuildRevenueData {
  hypotheses: BuildRevenueHypotheses;
  fees: Pick<FeeSettings, "buildMediationFeePct" | "buildSuccessFeePct">;
  projects: Awaited<ReturnType<typeof getBuildRevenueByProject>>;
  byMediator: MediatorRevenue[];
  billedCents: number;
}

/**
 * Receita Construir (só Direção): hipóteses do cenário anual (settings.build_revenue), faturado por obra
 * (taxas registadas na caução simulada, que sobem quando a fiscal aprova uma etapa) e por mediadora.
 */
export async function getBuildRevenue(): Promise<BuildRevenueData> {
  const supabase = await createClient();
  const [fees, { data: setting }, projects, { data: families }, { data: mediators }] = await Promise.all([
    getFees(),
    supabase.from("settings").select("value").eq("key", "build_revenue").maybeSingle(),
    getBuildRevenueByProject(),
    supabase.from("families").select("id, mediator_id"),
    supabase.from("user_area_roles").select("user_id, profile:profiles!user_area_roles_user_id_fkey(name)").eq("area", "build").eq("role", "mediator"),
  ]);
  const { data: projectFamilies } = projects.length
    ? await supabase.from("projects").select("id, family_id").in("id", projects.map((p) => p.id))
    : { data: [] };

  const mediatorOfFamily = new Map((families ?? []).map((f) => [f.id, f.mediator_id as string | null]));
  const familyOfProject = new Map((projectFamilies ?? []).map((p) => [p.id, p.family_id]));
  const rows = new Map<string, MediatorRevenue>();
  for (const m of mediators ?? []) {
    const p = m.profile as unknown as { name: string } | null;
    rows.set(m.user_id, { id: m.user_id, name: p?.name ?? "", works: 0, contractCents: 0, billedCents: 0 });
  }
  for (const p of projects) {
    const mediatorId = mediatorOfFamily.get(familyOfProject.get(p.id) ?? "") ?? null;
    const key = mediatorId ?? "";
    const row = rows.get(key) ?? { id: mediatorId, name: "", works: 0, contractCents: 0, billedCents: 0 };
    row.works += 1;
    row.contractCents += Number(p.contract_value_cents);
    row.billedCents += p.mediationBilledCents + p.successBilledCents;
    rows.set(key, row);
  }

  return {
    hypotheses: { ...DEFAULT_BUILD_REVENUE, ...((setting?.value as Partial<BuildRevenueHypotheses> | undefined) ?? {}) },
    fees: { buildMediationFeePct: fees.buildMediationFeePct, buildSuccessFeePct: fees.buildSuccessFeePct },
    projects,
    byMediator: [...rows.values()].sort((a, b) => b.billedCents - a.billedCents || a.name.localeCompare(b.name)),
    billedCents: projects.reduce((a, p) => a + p.mediationBilledCents + p.successBilledCents, 0),
  };
}

export interface WorkHealth {
  work_id: string;
  project_id: string;
  builder_id: string;
  builder_name: string;
  family_name: string;
  title: string;
  stage_ord: number | null;
  stage_name_key: string | null;
  progress_pct: number;
  delay_days: number;
  deviation_pct: number;
  pending_change_orders: number;
  open_problems: number;
  light: "green" | "yellow" | "red";
  risk: number;
}

/** Backoffice "Obras": indicadores das obras EasyHouse, já ordenados por risco. Sem faturas nem custos linha a linha. */
export async function listWorksHealth(): Promise<WorkHealth[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("admin_works_health");
  return ((data ?? []) as WorkHealth[]).map((w) => ({ ...w, deviation_pct: Number(w.deviation_pct) }));
}

export interface ProSummary {
  pro_active: number;
  pro_trial: number;
  pro_past_due: number;
  pro_canceled: number;
  mrr_cents: number;
  price_cents: number;
}

/** Direção: subscrições Pro e receita mensal recorrente (a função só responde à Direção). */
export async function getProSummary(): Promise<ProSummary | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("pro_subscriptions_summary");
  const row = (Array.isArray(data) ? data[0] : data) as ProSummary | undefined;
  return row ? { ...row, mrr_cents: Number(row.mrr_cents) } : null;
}
