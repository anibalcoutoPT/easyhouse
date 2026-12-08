import "server-only";
import type { EntryKind, EntryStatus, WorkLight } from "@easyhouse/shared";
import { createClient } from "@/lib/supabase/server";

// Gestão da obra (web): leituras com a sessão do utilizador. Quem vê o quê está na BD (RLS e funções
// security definer que verificam o papel): os custos só chegam ao construtor; família, mediadora e fiscal
// só leem trabalhos a mais enviados e o diário partilhado; o backoffice só indicadores (admin_works_health).

export interface MyWork {
  work_id: string;
  kind: "easyhouse" | "external";
  project_id: string | null;
  external_project_id: string | null;
  title: string;
  municipality: string | null;
  active: boolean;
  writable: boolean;
  contract_cents: number;
  received_cents: number;
  spent_cents: number;
  to_receive_cents: number;
  progress_pct: number;
  delay_days: number;
  deviation_pct: number;
  light: WorkLight;
  worst_chapter_key: string | null;
  worst_chapter_pct: number | null;
  open_entries: number;
  pending_change_orders: number;
  today_task: string | null;
}

export async function getMyWorks(): Promise<MyWork[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_works");
  return ((data ?? []) as MyWork[]).map((w) => ({
    ...w,
    deviation_pct: Number(w.deviation_pct),
    worst_chapter_pct: w.worst_chapter_pct == null ? null : Number(w.worst_chapter_pct),
  }));
}

export interface PlanInfo {
  builder_id: string;
  plan: "free" | "pro";
  status: "trial" | "active" | "past_due" | "canceled";
  is_pro: boolean;
  trial_used: boolean;
  trial_ends_at: string | null;
  current_period_end: string | null;
  ends_at: string | null;
  has_stripe: boolean;
  price_cents: number;
  trial_days: number;
  free_max_works: number;
  free_max_crew: number;
  active_works: number;
  crew_count: number;
}

export async function getMyPlan(): Promise<PlanInfo | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_plan");
  return ((Array.isArray(data) ? data[0] : data) as PlanInfo | undefined) ?? null;
}

export interface BudgetLine {
  chapter_key: string;
  budget_cents: number;
  actual_cents: number;
  deviation_pct: number | null;
}

export async function getBudgetVsActual(workId: string): Promise<BudgetLine[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("work_budget_vs_actual", { p_work_id: workId });
  return ((data ?? []) as BudgetLine[]).map((l) => ({
    ...l,
    budget_cents: Number(l.budget_cents),
    actual_cents: Number(l.actual_cents),
    deviation_pct: l.deviation_pct == null ? null : Number(l.deviation_pct),
  }));
}

export interface Expense {
  id: string;
  chapter_key: string;
  kind: string;
  supplier: string | null;
  supplier_nif: string | null;
  spent_on: string;
  net_cents: number | null;
  vat_cents: number | null;
  total_cents: number;
  receipt_path: string | null;
  status: "draft" | "confirmed";
  source: "manual" | "photo";
}

export async function getExpenses(workId: string, filters: { chapter?: string; kind?: string; status?: string } = {}): Promise<Expense[]> {
  const supabase = await createClient();
  let q = supabase.from("expenses")
    .select("id, chapter_key, kind, supplier, supplier_nif, spent_on, net_cents, vat_cents, total_cents, receipt_path, status, source")
    .eq("work_id", workId).order("spent_on", { ascending: false }).order("created_at", { ascending: false });
  if (filters.chapter) q = q.eq("chapter_key", filters.chapter);
  if (filters.kind) q = q.eq("kind", filters.kind);
  if (filters.status) q = q.eq("status", filters.status);
  const { data } = await q;
  return (data ?? []) as Expense[];
}

export interface LabourRow {
  id: string;
  day: string;
  started_at: string;
  ended_at: string | null;
  chapter_key: string;
  name: string;
  hours: number;
  cost_cents: number;
}

export async function getLabour(workId: string): Promise<LabourRow[]> {
  const supabase = await createClient();
  const [times, crew, rates] = await Promise.all([
    supabase.from("time_entries").select("id, day, started_at, ended_at, chapter_key, crew_member_id").eq("work_id", workId)
      .order("started_at", { ascending: false }).limit(500),
    supabase.from("crew_members").select("id, name"),
    supabase.from("crew_rates").select("crew_member_id, hourly_cost_cents"),
  ]);
  const name = new Map((crew.data ?? []).map((m) => [m.id as string, m.name as string]));
  const rate = new Map((rates.data ?? []).map((r) => [r.crew_member_id as string, r.hourly_cost_cents as number]));
  return (times.data ?? []).map((x) => {
    const hours = x.ended_at ? Math.max(0, (new Date(x.ended_at).getTime() - new Date(x.started_at).getTime()) / 3_600_000) : 0;
    return {
      id: x.id, day: x.day, started_at: x.started_at, ended_at: x.ended_at, chapter_key: x.chapter_key,
      name: name.get(x.crew_member_id) ?? "", hours, cost_cents: Math.round(hours * (rate.get(x.crew_member_id) ?? 0)),
    };
  });
}

export interface SiteEntry {
  id: string;
  kind: EntryKind;
  photo_path: string | null;
  body: string | null;
  author_id: string;
  author_name: string;
  happened_at: string;
  status: EntryStatus;
}

/** Hoje na obra: entradas de hoje e as faltas/problemas ainda por resolver; presenças de hoje; diário de hoje. */
export async function getToday(workId: string) {
  const supabase = await createClient();
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const day = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Lisbon" });
  const [entries, times, crew, diary] = await Promise.all([
    supabase.from("site_entries").select("id, kind, photo_path, body, author_id, happened_at, status").eq("work_id", workId)
      .or(`happened_at.gte.${start.toISOString()},and(kind.neq.photo,status.neq.resolved)`).order("happened_at", { ascending: false }),
    supabase.from("time_entries").select("id, crew_member_id, started_at, ended_at").eq("work_id", workId).eq("day", day).order("started_at"),
    supabase.from("crew_members").select("id, user_id, name"),
    supabase.from("site_diary").select("id, day, work_done, who_present, problems, shared_with_family, site_diary_photos(photo_path, shared)")
      .eq("work_id", workId).eq("day", day).maybeSingle(),
  ]);
  const byMember = new Map((crew.data ?? []).map((m) => [m.id as string, m.name as string]));
  const byUser = new Map((crew.data ?? []).map((m) => [m.user_id as string, m.name as string]));
  const list = entries.data ?? [];
  const missing = [...new Set(list.map((e) => e.author_id as string).filter((id) => !byUser.has(id)))];
  if (missing.length) {
    const { data: profs } = await supabase.from("profiles").select("id, name").in("id", missing);
    for (const p of profs ?? []) byUser.set(p.id as string, p.name as string);
  }
  const d = diary.data as null | {
    id: string; day: string; work_done: string | null; who_present: string | null; problems: string | null;
    shared_with_family: boolean; site_diary_photos: { photo_path: string; shared: boolean }[];
  };
  const urls = await signedUrls("fotos-obra", [...list.map((e) => e.photo_path as string | null), ...(d?.site_diary_photos ?? []).map((p) => p.photo_path)]);
  return {
    entries: list.map((e) => ({ ...e, author_name: byUser.get(e.author_id as string) ?? "" })) as SiteEntry[],
    times: (times.data ?? []).map((x) => ({ ...x, name: byMember.get(x.crew_member_id as string) ?? "" })) as {
      id: string; started_at: string; ended_at: string | null; name: string;
    }[],
    diary: d,
    urls,
  };
}

export interface DiaryDay {
  id: string;
  day: string;
  work_done: string | null;
  who_present: string | null;
  problems: string | null;
  shared_with_family: boolean;
  photos: { photo_path: string; shared: boolean }[];
}

/** Diário: o construtor vê todos; família, mediadora e fiscal só os partilhados e as fotos escolhidas (RLS). */
export async function getDiary(workId: string, limit = 30): Promise<{ days: DiaryDay[]; urls: Record<string, string> }> {
  const supabase = await createClient();
  const { data } = await supabase.from("site_diary")
    .select("id, day, work_done, who_present, problems, shared_with_family, site_diary_photos(photo_path, shared)")
    .eq("work_id", workId).order("day", { ascending: false }).limit(limit);
  const days = (data ?? []).map((d) => ({
    id: d.id, day: d.day, work_done: d.work_done, who_present: d.who_present, problems: d.problems,
    shared_with_family: d.shared_with_family,
    photos: (d.site_diary_photos ?? []) as { photo_path: string; shared: boolean }[],
  })) as DiaryDay[];
  return { days, urls: await signedUrls("fotos-obra", days.flatMap((d) => d.photos.map((p) => p.photo_path))) };
}

export interface ChangeOrder {
  id: string;
  work_id: string;
  description: string;
  photo_path: string | null;
  amount_cents: number;
  extra_days: number;
  chapter_key: string;
  status: "draft" | "sent" | "approved" | "refused";
  sent_at: string | null;
  decided_at: string | null;
  refusal_reason: string | null;
  created_at: string;
}

export async function getChangeOrders(workId: string): Promise<{ items: ChangeOrder[]; urls: Record<string, string> }> {
  const supabase = await createClient();
  const { data } = await supabase.from("change_orders")
    .select("id, work_id, description, photo_path, amount_cents, extra_days, chapter_key, status, sent_at, decided_at, refusal_reason, created_at")
    .eq("work_id", workId).order("created_at", { ascending: false });
  const items = (data ?? []) as ChangeOrder[];
  return { items, urls: await signedUrls("fotos-obra", items.map((i) => i.photo_path)) };
}

export interface CrewRow {
  id: string;
  name: string;
  lead: boolean;
  active: boolean;
  hourly_cost_cents: number;
  work_ids: string[];
}

export async function getCrew(): Promise<CrewRow[]> {
  const supabase = await createClient();
  const [members, rates, assigns] = await Promise.all([
    supabase.from("crew_members").select("id, name, lead, active").order("active", { ascending: false }).order("name"),
    supabase.from("crew_rates").select("crew_member_id, hourly_cost_cents"),
    supabase.from("crew_assignments").select("crew_member_id, work_id"),
  ]);
  const rate = new Map((rates.data ?? []).map((r) => [r.crew_member_id as string, r.hourly_cost_cents as number]));
  return (members.data ?? []).map((m) => ({
    ...m,
    hourly_cost_cents: rate.get(m.id as string) ?? 0,
    work_ids: (assigns.data ?? []).filter((a) => a.crew_member_id === m.id).map((a) => a.work_id as string),
  })) as CrewRow[];
}

export async function getTeamCode(): Promise<string> {
  const supabase = await createClient();
  const { data: plan } = await supabase.rpc("my_plan");
  const builderId = (Array.isArray(plan) ? plan[0] : plan)?.builder_id as string | undefined;
  if (!builderId) return "";
  const { data } = await supabase.from("builders").select("team_code").eq("id", builderId).maybeSingle();
  return (data?.team_code as string | undefined) ?? "";
}

export async function getExternalStages(externalProjectId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("external_project_stages").select("id, ord, name, pct, planned_end_on, status")
    .eq("external_project_id", externalProjectId).order("ord");
  return (data ?? []) as { id: string; ord: number; name: string; pct: number; planned_end_on: string | null; status: "pending" | "in_progress" | "done" }[];
}

/** URLs temporários de fotos privadas (o RLS do Storage decide quem as abre). */
export async function signedUrls(bucket: string, paths: (string | null | undefined)[]): Promise<Record<string, string>> {
  const list = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  if (!list.length) return {};
  const supabase = await createClient();
  const { data } = await supabase.storage.from(bucket).createSignedUrls(list, 60 * 30);
  const out: Record<string, string> = {};
  for (const r of data ?? []) if (r.path && r.signedUrl) out[r.path] = r.signedUrl;
  return out;
}

export interface PartyWork {
  work_id: string;
  project_id: string;
  title: string;
  family_name: string;
  builder_name: string;
  pending_change_orders: number;
  stale_change_orders: number;
  last_shared_diary: string | null;
}

/** Família, mediadora e fiscal: as obras de que fazem parte (sem valores internos). */
export async function getPartyWorks(): Promise<PartyWork[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_party_works");
  return (data ?? []) as PartyWork[];
}
