import type { EntryKind, EntryStatus } from "@easyhouse/shared";
import { supabase } from "@/lib/supabase";
import { currentUser } from "./me";

// Gestão da obra na app. As regras de acesso estão na BD (RLS + funções): a equipa só lê a obra associada e
// nunca recebe valores; os números do construtor vêm de work_money / work_budget_vs_actual / my_works.

export interface CrewWork {
  work_id: string;
  title: string;
  municipality: string | null;
  today_task: string | null;
  crew_member_id: string;
  member_name: string;
  is_lead: boolean;
  builder_name: string;
  checked_in_at: string | null;
}

export async function crewToday(): Promise<CrewWork[]> {
  const { data, error } = await supabase.rpc("crew_today");
  if (error) throw error;
  return (data ?? []) as CrewWork[];
}

export interface SiteEntry {
  id: string;
  work_id: string;
  kind: EntryKind;
  photo_path: string | null;
  body: string | null;
  author_id: string;
  happened_at: string;
  status: EntryStatus;
  client_ref: string | null;
}

/** Início do dia de hoje (hora do telemóvel) em ISO. */
export function startOfToday(): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

/** O que esta pessoa já enviou hoje (o RLS só devolve as suas entradas). */
export async function myEntriesToday(workId: string): Promise<SiteEntry[]> {
  const me = await currentUser();
  if (!me) return [];
  const { data, error } = await supabase
    .from("site_entries")
    .select("id, work_id, kind, photo_path, body, author_id, happened_at, status, client_ref")
    .eq("work_id", workId)
    .eq("author_id", me.id)
    .gte("happened_at", startOfToday())
    .order("happened_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as SiteEntry[];
}

export interface TimeEntry {
  id: string;
  work_id: string;
  crew_member_id: string;
  day: string;
  started_at: string;
  ended_at: string | null;
  chapter_key: string;
  client_ref: string | null;
}

export async function myTimeToday(workId: string): Promise<TimeEntry[]> {
  const { data, error } = await supabase
    .from("time_entries")
    .select("id, work_id, crew_member_id, day, started_at, ended_at, chapter_key, client_ref")
    .eq("work_id", workId)
    .gte("started_at", startOfToday())
    .order("started_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as TimeEntry[];
}

/** URL temporário de uma foto privada da obra (o RLS do Storage decide quem a pode abrir). */
export async function photoUrl(path: string | null, bucket = "fotos-obra"): Promise<string | null> {
  if (!path) return null;
  const { data } = await supabase.storage.from(bucket).createSignedUrl(path, 60 * 30);
  return data?.signedUrl ?? null;
}

export async function photoUrls(paths: (string | null)[], bucket = "fotos-obra"): Promise<Record<string, string>> {
  const list = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  if (!list.length) return {};
  const { data } = await supabase.storage.from(bucket).createSignedUrls(list, 60 * 30);
  const out: Record<string, string> = {};
  for (const r of data ?? []) if (r.path && r.signedUrl) out[r.path] = r.signedUrl;
  return out;
}

// ---------------------------------------------------------------------------
// Construtor (só gestores do construtor: o RLS e as funções da BD recusam os outros)
// ---------------------------------------------------------------------------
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
  light: "green" | "yellow" | "red";
  worst_chapter_key: string | null;
  worst_chapter_pct: number | null;
  open_entries: number;
  pending_change_orders: number;
  today_task: string | null;
}

export async function myWorks(): Promise<MyWork[]> {
  const { data, error } = await supabase.rpc("my_works");
  if (error) throw error;
  return ((data ?? []) as MyWork[]).map((w) => ({ ...w, deviation_pct: Number(w.deviation_pct), worst_chapter_pct: w.worst_chapter_pct == null ? null : Number(w.worst_chapter_pct) }));
}

export interface CrewRow {
  id: string;
  user_id: string;
  name: string;
  lead: boolean;
  active: boolean;
  hourly_cost_cents: number;
  work_ids: string[];
}

export async function myCrew(): Promise<CrewRow[]> {
  const [members, rates, assigns] = await Promise.all([
    supabase.from("crew_members").select("id, user_id, name, lead, active").order("active", { ascending: false }).order("name"),
    supabase.from("crew_rates").select("crew_member_id, hourly_cost_cents"),
    supabase.from("crew_assignments").select("crew_member_id, work_id"),
  ]);
  if (members.error) throw members.error;
  const rate = new Map((rates.data ?? []).map((r) => [r.crew_member_id, r.hourly_cost_cents as number]));
  return (members.data ?? []).map((m) => ({
    ...m,
    hourly_cost_cents: rate.get(m.id) ?? 0,
    work_ids: (assigns.data ?? []).filter((a) => a.crew_member_id === m.id).map((a) => a.work_id as string),
  })) as CrewRow[];
}

export interface WorkToday {
  times: (TimeEntry & { name: string })[];
  entries: (SiteEntry & { author_name: string })[];
  diary: { id: string; work_done: string | null; who_present: string | null; problems: string | null; shared_with_family: boolean; photos: { photo_path: string; shared: boolean }[] } | null;
  urls: Record<string, string>;
}

/** Hoje na obra: presenças de hoje, entradas de hoje e as faltas/problemas ainda abertos, e o diário de hoje. */
export async function workToday(workId: string): Promise<WorkToday> {
  const today = startOfToday();
  const day = new Date().toLocaleDateString("sv-SE");
  const [times, crew, entries, diary] = await Promise.all([
    supabase.from("time_entries").select("id, work_id, crew_member_id, day, started_at, ended_at, chapter_key, client_ref")
      .eq("work_id", workId).eq("day", day).order("started_at"),
    supabase.from("crew_members").select("id, user_id, name"),
    supabase.from("site_entries").select("id, work_id, kind, photo_path, body, author_id, happened_at, status, client_ref")
      .eq("work_id", workId).or(`happened_at.gte.${today},and(kind.neq.photo,status.neq.resolved)`)
      .order("happened_at", { ascending: false }),
    supabase.from("site_diary").select("id, work_done, who_present, problems, shared_with_family, site_diary_photos(photo_path, shared)")
      .eq("work_id", workId).eq("day", day).maybeSingle(),
  ]);
  if (entries.error) throw entries.error;
  const byMember = new Map((crew.data ?? []).map((m) => [m.id as string, m.name as string]));
  const byUser = new Map((crew.data ?? []).map((m) => [m.user_id as string, m.name as string]));
  const list = (entries.data ?? []) as SiteEntry[];
  // Nome de quem enviou: equipa (crew_members) ou o próprio construtor (perfil).
  const missing = [...new Set(list.map((e) => e.author_id).filter((id) => !byUser.has(id)))];
  if (missing.length) {
    const { data: profs } = await supabase.from("profiles").select("id, name").in("id", missing);
    for (const p of profs ?? []) byUser.set(p.id as string, p.name as string);
  }
  const d = diary.data as unknown as (WorkToday["diary"] & { site_diary_photos?: { photo_path: string; shared: boolean }[] }) | null;
  const urls = await photoUrls([...list.map((e) => e.photo_path), ...(d?.site_diary_photos ?? []).map((p) => p.photo_path)]);
  return {
    times: ((times.data ?? []) as TimeEntry[]).map((x) => ({ ...x, name: byMember.get(x.crew_member_id) ?? "" })),
    entries: list.map((e) => ({ ...e, author_name: byUser.get(e.author_id) ?? "" })),
    diary: d ? { id: d.id, work_done: d.work_done, who_present: d.who_present, problems: d.problems, shared_with_family: d.shared_with_family, photos: d.site_diary_photos ?? [] } : null,
    urls,
  };
}

export async function setEntryStatus(id: string, status: EntryStatus) {
  const { error } = await supabase.from("site_entries").update({ status }).eq("id", id);
  if (error) throw error;
}

export async function setTodayTask(workId: string, task: string) {
  const { error } = await supabase.from("site_works").update({ today_task: task.trim().slice(0, 200) || null }).eq("id", workId);
  if (error) throw error;
}

/** Guarda o diário do dia (cria ou atualiza) e as fotos escolhidas, com o que fica partilhado com a família. */
export async function saveDiary(workId: string, input: {
  work_done: string; who_present: string; problems: string; shared_with_family: boolean;
  photos: { photo_path: string; shared: boolean }[];
}) {
  const day = new Date().toLocaleDateString("sv-SE");
  const { data, error } = await supabase.from("site_diary").upsert({
    work_id: workId, day, work_done: input.work_done.trim() || null, who_present: input.who_present.trim() || null,
    problems: input.problems.trim() || null, shared_with_family: input.shared_with_family,
  }, { onConflict: "work_id,day" }).select("id").single();
  if (error) throw error;
  await supabase.from("site_diary_photos").delete().eq("diary_id", data.id);
  if (input.photos.length) {
    const { error: pe } = await supabase.from("site_diary_photos").insert(input.photos.map((p) => ({ diary_id: data.id, ...p })));
    if (pe) throw pe;
  }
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

export async function changeOrders(workId: string): Promise<ChangeOrder[]> {
  const { data, error } = await supabase.from("change_orders")
    .select("id, work_id, description, photo_path, amount_cents, extra_days, chapter_key, status, sent_at, decided_at, refusal_reason, created_at")
    .eq("work_id", workId).order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as ChangeOrder[];
}

/** Trabalho a mais: cria e envia logo à família (uma ação principal). */
export async function createAndSendChangeOrder(input: {
  workId: string; description: string; amountCents: number; extraDays: number; chapterKey: string; photoPath: string | null;
}) {
  const { data, error } = await supabase.from("change_orders").insert({
    work_id: input.workId, description: input.description.trim(), amount_cents: input.amountCents,
    extra_days: input.extraDays, chapter_key: input.chapterKey, photo_path: input.photoPath,
  }).select("id").single();
  if (error) throw error;
  const { error: se } = await supabase.rpc("send_change_order", { p_id: data.id });
  if (se) throw se;
}

export async function createExpense(input: {
  workId: string; chapterKey: string; kind: string; supplier: string | null; supplierNif: string | null; spentOn: string | null;
  netCents: number | null; vatCents: number | null; totalCents: number; receiptPath: string | null; source: "manual" | "photo";
}) {
  const { error } = await supabase.from("expenses").insert({
    work_id: input.workId, chapter_key: input.chapterKey, kind: input.kind, supplier: input.supplier, supplier_nif: input.supplierNif,
    spent_on: input.spentOn ?? undefined, net_cents: input.netCents, vat_cents: input.vatCents, total_cents: input.totalCents,
    receipt_path: input.receiptPath, status: "confirmed", source: input.source,
  });
  if (error) throw error;
}

export async function setCrewActive(id: string, active: boolean) {
  const { error } = await supabase.from("crew_members").update({ active }).eq("id", id);
  if (error) throw error;
}

export async function setCrewAssignment(memberId: string, workId: string, on: boolean) {
  const { error } = on
    ? await supabase.from("crew_assignments").insert({ crew_member_id: memberId, work_id: workId })
    : await supabase.from("crew_assignments").delete().eq("crew_member_id", memberId).eq("work_id", workId);
  if (error && error.code !== "23505") throw error;
}

/** Mensagem de erro da BD → chave de i18n (site.err.*, plan.err.*, build.err.*). */
export function errKey(e: unknown): string {
  const msg = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : "";
  const hit = msg.match(/(site|plan|build)\.err\.[A-Za-z]+/);
  if (hit) return hit[0];
  if (typeof e === "object" && e && "code" in e && (e as { code: string }).code === "42501") return "site.err.readOnly";
  return "site.err.generic";
}

// ---------------------------------------------------------------------------
// Família, mediadora e fiscal: trabalhos a mais enviados e diário partilhado (sem valores internos)
// ---------------------------------------------------------------------------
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

export async function partyWorks(): Promise<PartyWork[]> {
  const { data, error } = await supabase.rpc("my_party_works");
  if (error) throw error;
  return (data ?? []) as PartyWork[];
}

export interface DiaryDay {
  id: string;
  day: string;
  work_done: string | null;
  who_present: string | null;
  problems: string | null;
  photos: string[];
}

/** O RLS só devolve à família os dias partilhados e as fotos escolhidas. */
export async function sharedDiary(workId: string): Promise<DiaryDay[]> {
  const { data, error } = await supabase.from("site_diary")
    .select("id, day, work_done, who_present, problems, site_diary_photos(photo_path, shared)")
    .eq("work_id", workId).eq("shared_with_family", true).order("day", { ascending: false }).limit(30);
  if (error) throw error;
  return (data ?? []).map((d) => ({
    id: d.id, day: d.day, work_done: d.work_done, who_present: d.who_present, problems: d.problems,
    photos: ((d.site_diary_photos ?? []) as { photo_path: string; shared: boolean }[]).filter((p) => p.shared).map((p) => p.photo_path),
  }));
}

export async function decideChangeOrder(id: string, decision: "approved" | "refused", reason?: string) {
  const { error } = await supabase.rpc("decide_change_order", { p_id: id, p_decision: decision, p_reason: reason?.slice(0, 500) ?? null });
  if (error) throw error;
}
