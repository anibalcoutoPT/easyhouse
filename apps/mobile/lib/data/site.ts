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
