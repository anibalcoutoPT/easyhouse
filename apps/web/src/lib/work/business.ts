import "server-only";
import { cache } from "react";
import type { OfferRow } from "@easyhouse/shared";
import { createClient } from "@/lib/supabase/server";
import { getMyBusinessProfile } from "./data";

// Recrutar: leituras do dono do perfil profissional. Contactos só com response_contact (depois de partilhados).

export interface WorkPlan {
  business_id: string;
  is_pro: boolean;
  max_offers: number;
  active_offers: number;
  invites_today: number;
  invites_per_day: number;
  has_site_management: boolean;
}

export interface OwnOffer extends Omit<OfferRow, "business_name" | "business_kind" | "impic_number" | "impic_kind" | "verified_at" | "my_response_status" | "concelho_name" | "district_name"> {
  status: "draft" | "pending_review" | "published" | "paused" | "closed" | "rejected";
  review_reason: string | null;
  concelho_name: string;
  district_name: string;
  responses: number;
  new_responses: number;
}

export interface WorkerCard {
  worker_id: string;
  short_name: string;
  trades: { key: string; years: number }[] | null;
  concelhos: string[];
  whole_district: string | null;
  available_from: string | null;
  languages: string[];
  driving_licence: string;
  safety_training: boolean;
  positive_references: number;
}

export interface ResponseCard extends WorkerCard {
  response_id: string;
  status: "new" | "contact_requested" | "contact_shared" | "hired" | "not_selected" | "withdrawn";
  origin: "interest" | "invite";
  created_at: string;
  contact_shared_at: string | null;
  hired_at: string | null;
  hired_confirmed_at: string | null;
  in_crew: boolean;
  contact?: { name: string; phone: string | null; email: string } | null;
}

export const getMyPlan = cache(async (): Promise<WorkPlan | null> => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("work_my_plan");
  return ((data ?? [])[0] as WorkPlan | undefined) ?? null;
});

type OfferDbRow = Omit<OwnOffer, "trade_keys" | "include_keys" | "concelho_name" | "district_name" | "responses" | "new_responses"> & {
  job_offer_trades: { catalog_items: { key: string } | null }[];
  job_offer_includes: { catalog_items: { key: string } | null }[];
  municipalities: { name: string; districts: { name: string } | null } | null;
  job_responses: { status: string }[];
};

const OFFER_SELECT = "*, job_offer_trades(catalog_items(key)), job_offer_includes(catalog_items(key)), municipalities(name, districts(name)), job_responses(status)";

function toOwnOffer(o: OfferDbRow): OwnOffer {
  const { job_offer_trades, job_offer_includes, municipalities, job_responses, ...rest } = o;
  return {
    ...rest,
    trade_keys: job_offer_trades.map((x) => x.catalog_items?.key ?? "").filter(Boolean),
    include_keys: job_offer_includes.map((x) => x.catalog_items?.key ?? "").filter(Boolean),
    concelho_name: municipalities?.name ?? "",
    district_name: municipalities?.districts?.name ?? "",
    responses: job_responses.filter((r) => r.status !== "withdrawn").length,
    new_responses: job_responses.filter((r) => r.status === "new").length,
  };
}

export async function myOffers(): Promise<OwnOffer[]> {
  const b = await getMyBusinessProfile();
  if (!b) return [];
  const supabase = await createClient();
  const { data } = await supabase.from("job_offers").select(OFFER_SELECT).eq("business_id", b.id).order("created_at", { ascending: false });
  return ((data ?? []) as unknown as OfferDbRow[]).map(toOwnOffer);
}

export async function ownOffer(id: string): Promise<OwnOffer | null> {
  const b = await getMyBusinessProfile();
  if (!b) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("job_offers").select(OFFER_SELECT).eq("id", id).eq("business_id", b.id).maybeSingle();
  return data ? toOwnOffer(data as unknown as OfferDbRow) : null;
}

/** Interessados (sem contactos), com o contacto só nas respostas em que a pessoa já o partilhou. */
export async function offerResponses(offerId: string): Promise<ResponseCard[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("work_offer_responses", { p_offer_id: offerId });
  const list = (data ?? []) as ResponseCard[];
  return Promise.all(list.map(async (r) => {
    if (!r.contact_shared_at) return r;
    const { data: c } = await supabase.rpc("response_contact", { p_response_id: r.response_id });
    return { ...r, contact: ((c ?? [])[0] as ResponseCard["contact"]) ?? null };
  }));
}

/** "Procurar pessoas" (Pro). Devolve null se o plano não o permite. */
export async function workersForOffer(offerId: string): Promise<(WorkerCard & { my_response_status: string | null })[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("workers_for_offer", { p_offer_id: offerId });
  if (error) return null;
  return (data ?? []) as (WorkerCard & { my_response_status: string | null })[];
}

/** Estado visível da verificação: Em verificação / Verificado até <data> / Expira em breve / Expirado / Recusado / Suspenso. */
export function verificationState(b: { verification_status: string; expires_at: string | null }, now = new Date()):
  "pending" | "verified" | "expiring" | "expired" | "rejected" | "suspended" {
  if (b.verification_status !== "verified") return b.verification_status as "pending" | "expired" | "rejected" | "suspended";
  if (!b.expires_at || new Date(b.expires_at) <= now) return "expired";
  return new Date(b.expires_at).getTime() - now.getTime() < 30 * 86_400_000 ? "expiring" : "verified";
}
