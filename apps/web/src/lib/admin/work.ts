import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { BusinessProfile } from "@/lib/work/data";

// Backoffice do Trabalho (administração de Construir e Direção): o RLS deixa o admin do Trabalho ler os perfis
// profissionais, as ofertas, as denúncias e os documentos (bucket privado trabalho-docs).

export interface AdminBusiness extends BusinessProfile {
  hq_name: string | null;
  owner_email: string | null;
  insurance_url: string | null;
}

async function withDocs(rows: (BusinessProfile & { municipalities: { name: string } | null; profiles: { email: string } | null })[]): Promise<AdminBusiness[]> {
  const supabase = await createClient();
  const paths = rows.map((r) => r.insurance_policy_file).filter((p): p is string => Boolean(p));
  const { data: signed } = paths.length
    ? await supabase.storage.from("trabalho-docs").createSignedUrls(paths, 900)
    : { data: [] as { path: string | null; signedUrl: string }[] };
  return rows.map(({ municipalities, profiles, ...b }) => ({
    ...b,
    hq_name: municipalities?.name ?? null,
    owner_email: profiles?.email ?? null,
    insurance_url: signed?.find((s) => s.path === b.insurance_policy_file)?.signedUrl ?? null,
  }));
}

const SELECT = "*, municipalities(name), profiles!business_profiles_user_id_fkey(email)";

export async function pendingBusinesses(): Promise<AdminBusiness[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("business_profiles").select(SELECT).eq("verification_status", "pending").order("created_at");
  return withDocs((data ?? []) as never);
}

/** Verificações que expiram nos próximos 30 dias. */
export async function expiringBusinesses(): Promise<AdminBusiness[]> {
  const supabase = await createClient();
  const limit = new Date(Date.now() + 30 * 86_400_000).toISOString();
  const { data } = await supabase.from("business_profiles").select(SELECT).eq("verification_status", "verified")
    .lte("expires_at", limit).order("expires_at");
  return withDocs((data ?? []) as never);
}

export interface ReviewOffer {
  id: string; kind: string; notes: string | null; review_reason: string | null; created_at: string;
  business: string; concelho: string;
}

export async function offersInReview(): Promise<ReviewOffer[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("job_offers")
    .select("id, kind, notes, review_reason, created_at, business_profiles(legal_name), municipalities(name)")
    .eq("status", "pending_review").order("created_at");
  return ((data ?? []) as unknown as (Omit<ReviewOffer, "business" | "concelho"> & { business_profiles: { legal_name: string } | null; municipalities: { name: string } | null })[])
    .map(({ business_profiles, municipalities, ...o }) => ({ ...o, business: business_profiles?.legal_name ?? "", concelho: municipalities?.name ?? "" }));
}

export interface OpenReport { id: string; target_kind: string; target_id: string; reason: string; details: string | null; created_at: string; offer_notes: string | null; business: string | null }

export async function openReports(): Promise<OpenReport[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("reports").select("id, target_kind, target_id, reason, details, created_at").eq("status", "open").order("created_at");
  const reports = data ?? [];
  const offerIds = reports.filter((r) => r.target_kind === "offer").map((r) => r.target_id);
  const { data: offers } = offerIds.length
    ? await supabase.from("job_offers").select("id, notes, business_profiles(legal_name)").in("id", offerIds)
    : { data: [] };
  return reports.map((r) => {
    const o = (offers ?? []).find((x) => x.id === r.target_id) as unknown as { notes: string | null; business_profiles: { legal_name: string } | null } | undefined;
    return { ...r, offer_notes: o?.notes ?? null, business: o?.business_profiles?.legal_name ?? null };
  });
}

export async function workStats(): Promise<{ district: string; trade: string; active_offers: number; interested: number; hires: number }[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("work_admin_stats");
  return (data ?? []) as never;
}

export async function workSettings(): Promise<{ minWageCents: number | null; verificationMonths: number }> {
  const supabase = await createClient();
  const { data } = await supabase.from("settings").select("key, value").in("key", ["min_wage_monthly_cents", "verification_months"]);
  const get = (k: string) => (data ?? []).find((x) => x.key === k)?.value;
  return { minWageCents: get("min_wage_monthly_cents") != null ? Number(get("min_wage_monthly_cents")) : null, verificationMonths: Number(get("verification_months") ?? 6) };
}

export async function pendingFileCleanup(): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase.from("work_file_cleanup").select("id", { count: "exact", head: true });
  return count ?? 0;
}
