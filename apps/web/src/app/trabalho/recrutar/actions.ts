"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { OFFER_NOTES_MAX } from "@easyhouse/shared";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";
import { getMyBusinessProfile } from "@/lib/work/data";
import { workErrKey as errKey } from "@/lib/work/schemas";

// Recrutar: as regras (verificação, plano, salário mínimo, palavras proibidas, limites de convites) vivem na BD;
// aqui só se valida a forma e se traduzem os erros para chaves de i18n.

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };
const ok = (): Result => { revalidatePath("/trabalho", "layout"); return { ok: true }; };

const businessSchema = z.object({
  kind: z.enum(["company", "self_employed"]),
  legal_name: z.string().trim().min(2).max(160),
  nif: z.string().trim().regex(/^[0-9]{9}$/),
  impic_number: z.string().trim().min(3).max(40).nullable(),
  impic_kind: z.enum(["alvara", "certificado"]).nullable(),
  insurance_insurer: z.string().trim().min(2).max(120).nullable(),
  insurance_valid_until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  hq_concelho_id: z.string().regex(/^\d{4}$/).nullable(),
  phone: z.string().trim().min(6).max(30).nullable(),
  email: z.string().trim().email().nullable(),
}).refine((v) => v.kind === "self_employed" || v.impic_number, { message: "impic" })
  .refine((v) => Boolean(v.impic_number) === Boolean(v.impic_kind), { message: "impicKind" });

/** Criar ou alterar o perfil profissional. Mudar dados-chave depois de verificado volta a pôr "Em verificação". */
export async function saveBusinessProfile(input: unknown, next?: string): Promise<Result> {
  const me = await getAccess();
  if (!me) return { ok: false, error: "work.err.forbidden" };
  const parsed = businessSchema.safeParse(input);
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message;
    return { ok: false, error: msg === "impic" ? "work.err.impicRequired" : msg === "impicKind" ? "work.err.impicKind" : "work.err.invalid" };
  }
  const supabase = await createClient();
  const current = await getMyBusinessProfile();
  const { error } = current
    ? await supabase.from("business_profiles").update(parsed.data).eq("id", current.id)
    : await supabase.from("business_profiles").insert({ ...parsed.data, user_id: me.userId });
  if (error?.code === "23505") return { ok: false, error: "work.err.nifExists" };
  if (error) return { ok: false, error: errKey(error) };
  if (next) { revalidatePath("/trabalho", "layout"); redirect(next); }
  return ok();
}

const DOC_TYPES: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Apólice do seguro (PDF ou imagem) no bucket privado trabalho-docs/<user_id>/; só o dono e a administração leem. */
export async function uploadInsurance(formData: FormData): Promise<Result> {
  const me = await getAccess();
  const file = formData.get("insurance");
  const b = await getMyBusinessProfile();
  if (!me || !b || !(file instanceof File) || file.size === 0) return { ok: false, error: "work.err.invalid" };
  if (!DOC_TYPES[file.type] || file.size > 10 * 1024 * 1024) return { ok: false, error: "work.err.file" };
  const supabase = await createClient();
  const path = `${me.userId}/insurance-${Date.now()}.${DOC_TYPES[file.type]}`;
  const { error: upErr } = await supabase.storage.from("trabalho-docs").upload(path, file, { contentType: file.type });
  if (upErr) return { ok: false, error: "work.err.file" };
  const { error } = await supabase.from("business_profiles").update({ insurance_policy_file: path }).eq("id", b.id);
  if (error) {
    await supabase.storage.from("trabalho-docs").remove([path]);
    return { ok: false, error: errKey(error) };
  }
  if (b.insurance_policy_file) await supabase.storage.from("trabalho-docs").remove([b.insurance_policy_file]);
  return ok();
}

const offerSchema = z.object({
  kind: z.enum(["employment", "subcontract"]),
  trades: z.array(z.string().min(1).max(80)).min(1).max(5),
  vacancies: z.number().int().min(1).max(50),
  concelho_id: z.string().regex(/^\d{4}$/),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  contract_type: z.enum(["permanent", "fixed_term"]).nullable(),
  duration_months: z.number().int().min(1).max(60).nullable(),
  schedule: z.enum(["full_time", "part_time"]).nullable(),
  salary_min_cents: z.number().int().positive().nullable(),
  salary_max_cents: z.number().int().positive().nullable(),
  price_mode: z.enum(["fixed", "quote"]).nullable(),
  price_value_cents: z.number().int().positive().nullable(),
  includes: z.array(z.string().min(1).max(80)).max(20),
  requirements: z.record(z.string(), z.union([z.boolean(), z.number().int().min(0).max(60)])),
  notes: z.string().trim().max(OFFER_NOTES_MAX).nullable(),
}).refine((v) => v.kind !== "employment" || (v.salary_min_cents && v.salary_max_cents && v.contract_type && v.schedule), { message: "salary" })
  .refine((v) => v.kind !== "subcontract" || v.price_mode, { message: "price" });

/**
 * Nova oferta: grava como rascunho com ofícios e "inclui", e depois publica. A BD decide: publicada, ou
 * "em revisão" com o motivo (palavras proibidas), ou recusa (sem verificação, plano, salário mínimo).
 */
export async function createOffer(input: unknown): Promise<Result<{ id: string; status: string; reason: string | null }>> {
  const parsed = offerSchema.safeParse(input);
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message;
    return { ok: false, error: msg === "salary" ? "work.err.salaryRequired" : msg === "price" ? "work.err.priceRequired" : "work.err.invalid" };
  }
  const b = await getMyBusinessProfile();
  if (!b) return { ok: false, error: "work.err.forbidden" };
  const { trades, includes, ...v } = parsed.data;
  const employment = v.kind === "employment";
  const supabase = await createClient();
  const { data: ids } = await supabase.from("catalog_items").select("id, key, list_key")
    .in("list_key", ["trades", "job_includes"]).in("key", [...trades, ...includes]);
  const idOf = (list: string, key: string) => (ids ?? []).find((x) => x.list_key === list && x.key === key)?.id;
  if (trades.some((k) => !idOf("trades", k)) || includes.some((k) => !idOf("job_includes", k))) return { ok: false, error: "work.err.invalid" };

  const { data: offer, error } = await supabase.from("job_offers").insert({
    business_id: b.id, kind: v.kind, vacancies: v.vacancies, concelho_id: v.concelho_id, start_date: v.start_date,
    contract_type: employment ? v.contract_type : null,
    duration_months: employment && v.contract_type === "fixed_term" ? v.duration_months : null,
    schedule: employment ? v.schedule : null,
    salary_min_cents: employment ? v.salary_min_cents : null, salary_max_cents: employment ? v.salary_max_cents : null,
    price_mode: employment ? null : v.price_mode, price_value_cents: !employment && v.price_mode === "fixed" ? v.price_value_cents : null,
    requirements: v.requirements, notes: v.notes || null, status: "draft",
  }).select("id").single();
  if (error || !offer) return { ok: false, error: errKey(error) };
  const rel = await Promise.all([
    supabase.from("job_offer_trades").insert(trades.map((k) => ({ offer_id: offer.id, trade_id: idOf("trades", k)! }))),
    includes.length ? supabase.from("job_offer_includes").insert(includes.map((k) => ({ offer_id: offer.id, item_id: idOf("job_includes", k)! }))) : null,
  ]);
  const relErr = rel.find((r) => r?.error)?.error;
  if (relErr) {
    await supabase.from("job_offers").delete().eq("id", offer.id);
    return { ok: false, error: errKey(relErr) };
  }
  const { data: pub, error: pubErr } = await supabase.from("job_offers").update({ status: "published" }).eq("id", offer.id)
    .select("status, review_reason").single();
  if (pubErr) {
    await supabase.from("job_offers").delete().eq("id", offer.id);
    return { ok: false, error: errKey(pubErr) };
  }
  revalidatePath("/trabalho", "layout");
  return { ok: true, id: offer.id, status: pub.status, reason: pub.review_reason };
}

const uuid = z.string().uuid();

/** Pausar, voltar a publicar ou fechar uma oferta. */
export async function setOfferStatus(offerId: string, status: "published" | "paused" | "closed"): Promise<Result> {
  if (!uuid.safeParse(offerId).success || !["published", "paused", "closed"].includes(status)) return { ok: false, error: "work.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.from("job_offers").update({ status }).eq("id", offerId);
  return error ? { ok: false, error: errKey(error) } : ok();
}

async function rpc(fn: string, args: Record<string, unknown>): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(fn as never, args as never);
  return error ? { ok: false, error: errKey(error) } : ok();
}

export async function requestContact(responseId: string) {
  return uuid.safeParse(responseId).success ? rpc("work_request_contact", { p_response_id: responseId }) : { ok: false as const, error: "work.err.invalid" };
}
export async function setOutcome(responseId: string, outcome: "hired" | "not_selected") {
  return uuid.safeParse(responseId).success ? rpc("work_set_outcome", { p_response_id: responseId, p_outcome: outcome }) : { ok: false as const, error: "work.err.invalid" };
}
export async function invite(offerId: string, workerId: string) {
  return uuid.safeParse(offerId).success && uuid.safeParse(workerId).success
    ? rpc("work_invite", { p_offer_id: offerId, p_worker_id: workerId }) : { ok: false as const, error: "work.err.invalid" };
}
export async function joinCrew(responseId: string) {
  return uuid.safeParse(responseId).success ? rpc("work_join_crew", { p_response_id: responseId }) : { ok: false as const, error: "work.err.invalid" };
}
