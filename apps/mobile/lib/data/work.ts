import type { BusinessProfile, OfferDetail, OfferRow, WorkerProfile } from "@easyhouse/shared";
import { supabase } from "@/lib/supabase";
import { currentUser } from "@/lib/data/me";

// Trabalho na app: as mesmas leituras de apps/web/src/lib/work/data.ts, com a sessão do utilizador.
// As empresas nunca leem worker_profiles: o RLS e as funções (offers_for_me, work_offer_detail…) decidem o que se vê.

export async function getMyWorkerProfile(): Promise<WorkerProfile | null> {
  const me = await currentUser();
  if (!me) return null;
  const { data: w } = await supabase.from("worker_profiles").select("*").eq("user_id", me.id).maybeSingle();
  if (!w) return null;
  const [{ data: trades }, { data: areas }, { data: photos }] = await Promise.all([
    supabase.from("worker_trades").select("years, catalog_items(key)").eq("worker_id", me.id),
    supabase.from("worker_areas").select("concelho_id").eq("worker_id", me.id),
    supabase.from("worker_photos").select("id, path").eq("worker_id", me.id).order("sort_order"),
  ]);
  const paths = (photos ?? []).map((p) => p.path);
  const { data: signed } = paths.length
    ? await supabase.storage.from("trabalho-fotos").createSignedUrls(paths, 3600)
    : { data: [] as { path: string | null; signedUrl: string }[] };
  return {
    ...(w as Omit<WorkerProfile, "trades" | "areas" | "photos">),
    trades: (trades ?? []).map((t) => ({ key: (t.catalog_items as unknown as { key: string } | null)?.key ?? "", years: t.years })).filter((t) => t.key),
    areas: (areas ?? []).map((a) => a.concelho_id),
    photos: (photos ?? []).map((p) => ({ ...p, url: signed?.find((s) => s.path === p.path)?.signedUrl ?? null })),
  };
}

/** Pode ver subempreitadas: perfil por conta própria verificado e com IMPIC. */
export async function canSeeSubcontracts(): Promise<boolean> {
  const me = await currentUser();
  if (!me) return false;
  const { data } = await supabase.from("business_profiles").select("*").eq("user_id", me.id).maybeSingle();
  const b = data as BusinessProfile | null;
  return Boolean(b && b.kind === "self_employed" && b.impic_number && b.verification_status === "verified"
    && b.expires_at && new Date(b.expires_at) > new Date());
}

export async function offersForMe(): Promise<OfferRow[]> {
  void supabase.rpc("work_touch");
  const { data, error } = await supabase.rpc("offers_for_me");
  if (error) throw error;
  return (data ?? []) as OfferRow[];
}

export async function offerDetail(id: string): Promise<OfferDetail | null> {
  const { data, error } = await supabase.rpc("work_offer_detail", { p_offer_id: id });
  if (error) throw error;
  return ((data ?? [])[0] as OfferDetail | undefined) ?? null;
}

export async function myResponses(): Promise<OfferDetail[]> {
  const { data, error } = await supabase.rpc("work_my_responses");
  if (error) throw error;
  return (data ?? []) as OfferDetail[];
}

export async function myPhone(): Promise<string> {
  const me = await currentUser();
  if (!me) return "";
  const { data } = await supabase.from("profiles").select("phone").eq("id", me.id).single();
  return data?.phone ?? "";
}

export type Municipality = { code: string; district_code: string; name: string };

export async function placeLists(): Promise<{ districts: { code: string; name: string }[]; municipalities: Municipality[] }> {
  const [{ data: d }, { data: m }] = await Promise.all([
    supabase.from("districts").select("code, name").eq("active", true).order("sort_order"),
    supabase.from("municipalities").select("code, district_code, name").eq("active", true).order("name"),
  ]);
  return { districts: d ?? [], municipalities: m ?? [] };
}
