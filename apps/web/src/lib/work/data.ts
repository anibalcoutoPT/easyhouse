import "server-only";
import { cache } from "react";
import type { BusinessProfile, OfferDetail, OfferRow, WorkerProfile } from "@easyhouse/shared";
export type { BusinessProfile, OfferDetail, OfferRow, WorkerProfile };
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";

// Trabalho: leituras com o cliente do utilizador. As empresas nunca leem worker_profiles: o RLS e as funções
// (offers_for_me, work_offer_detail, workers_for_offer, response_contact) decidem o que cada um vê.

/** O CV do próprio, com ofícios, zonas e fotos (URLs assinados do bucket privado). */
export const getMyWorkerProfile = cache(async (): Promise<WorkerProfile | null> => {
  const me = await getAccess();
  if (!me) return null;
  const supabase = await createClient();
  const { data: w } = await supabase.from("worker_profiles").select("*").eq("user_id", me.userId).maybeSingle();
  if (!w) return null;
  const [{ data: trades }, { data: areas }, { data: photos }] = await Promise.all([
    supabase.from("worker_trades").select("years, catalog_items(key)").eq("worker_id", me.userId),
    supabase.from("worker_areas").select("concelho_id").eq("worker_id", me.userId),
    supabase.from("worker_photos").select("id, path").eq("worker_id", me.userId).order("sort_order"),
  ]);
  const paths = (photos ?? []).map((p) => p.path);
  const { data: signed } = paths.length
    ? await supabase.storage.from("trabalho-fotos").createSignedUrls(paths, 3600)
    : { data: [] as { path: string | null; signedUrl: string }[] };
  return {
    ...(w as Omit<WorkerProfile, "trades" | "areas" | "photos">),
    trades: (trades ?? []).map((t) => ({
      key: (t.catalog_items as unknown as { key: string } | null)?.key ?? "",
      years: t.years,
    })).filter((t) => t.key),
    areas: (areas ?? []).map((a) => a.concelho_id),
    photos: (photos ?? []).map((p) => ({ ...p, url: signed?.find((s) => s.path === p.path)?.signedUrl ?? null })),
  };
});

export const getMyBusinessProfile = cache(async (): Promise<BusinessProfile | null> => {
  const me = await getAccess();
  if (!me) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("business_profiles").select("*").eq("user_id", me.userId).maybeSingle();
  return (data as BusinessProfile | null) ?? null;
});

/** Validade da verificação (settings.verification_months). */
export async function verificationMonths(): Promise<number> {
  const supabase = await createClient();
  const { data } = await supabase.from("settings").select("value").eq("key", "verification_months").maybeSingle();
  return Number(data?.value ?? 6) || 6;
}

/** Pode ver subempreitadas: perfil por conta própria verificado e com IMPIC. */
export async function canSeeSubcontracts(): Promise<boolean> {
  const b = await getMyBusinessProfile();
  return Boolean(b && b.kind === "self_employed" && b.impic_number && b.verification_status === "verified"
    && b.expires_at && new Date(b.expires_at) > new Date());
}

export async function offersForMe(): Promise<OfferRow[]> {
  const supabase = await createClient();
  void supabase.rpc("work_touch");
  const { data } = await supabase.rpc("offers_for_me");
  return (data ?? []) as OfferRow[];
}

export async function offerDetail(id: string): Promise<OfferDetail | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("work_offer_detail", { p_offer_id: id });
  return ((data ?? [])[0] as OfferDetail | undefined) ?? null;
}

export async function myResponses(): Promise<OfferDetail[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("work_my_responses");
  return (data ?? []) as OfferDetail[];
}

/** Telemóvel guardado na conta (para pré-preencher "Partilhar o meu número"). */
export async function myPhone(): Promise<string> {
  const me = await getAccess();
  if (!me) return "";
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("phone").eq("id", me.userId).single();
  return data?.phone ?? "";
}

/** Concelhos de um distrito (código DICO e nome), para o passo "Onde quer trabalhar?". */
export async function municipalities(): Promise<{ code: string; district_code: string; name: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("municipalities").select("code, district_code, name").eq("active", true).order("name");
  return data ?? [];
}

export async function districtsList(): Promise<{ code: string; name: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("districts").select("code, name").eq("active", true).order("sort_order");
  return data ?? [];
}
