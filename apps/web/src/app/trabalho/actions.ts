"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { MAX_WORK_PHOTOS } from "@easyhouse/shared";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";
import { getLocale } from "@/lib/i18n";
import { deleteWorkerData } from "@/lib/work/delete";
import { registerWorker } from "@/lib/work/onboarding";
import { profileSchema, workErrKey as errKey } from "@/lib/work/schemas";

// Ações de quem procura trabalho. As regras vivem na base de dados (work_* e RLS); aqui só se valida a forma
// e se traduzem os erros para chaves de i18n (work.err.*, catalog.err.*).

export type Result = { ok: true } | { ok: false; error: string };


function done(): Result {
  revalidatePath("/trabalho", "layout");
  return { ok: true };
}

/** Fim do percurso "Procuro trabalho" (lib/work/onboarding.ts). */
export async function finishOnboarding(input: unknown): Promise<Result | { ok: true; confirmEmail: true }> {
  const supabase = await createClient();
  const me = await getAccess();
  const res = await registerWorker(supabase, me?.userId ?? null, input, await getLocale());
  if (!res.ok) return res;
  if (!res.hasSession) return { ok: true, confirmEmail: true };
  redirect("/trabalho/procuro/ofertas");
}

export async function saveCv(input: unknown): Promise<Result> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "work.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("work_save_profile", { p: parsed.data });
  return error ? { ok: false, error: errKey(error) } : done();
}

export async function setVisible(visible: boolean): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("work_set_visible", { p_visible: visible });
  return error ? { ok: false, error: errKey(error) } : done();
}

export async function suggestTrade(text: string): Promise<Result> {
  const v = z.string().trim().min(2).max(80).safeParse(text);
  if (!v.success) return { ok: false, error: "catalog.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("catalog_suggest", { p_list_key: "trades", p_text: v.data, p_lang: await getLocale() });
  return error ? { ok: false, error: errKey(error) } : { ok: true };
}

const uuid = z.string().uuid();

export async function expressInterest(offerId: string): Promise<Result> {
  if (!uuid.safeParse(offerId).success) return { ok: false, error: "work.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("work_express_interest", { p_offer_id: offerId });
  return error ? { ok: false, error: errKey(error) } : done();
}

export async function answerContact(responseId: string, accept: boolean, phone: string): Promise<Result> {
  if (!uuid.safeParse(responseId).success) return { ok: false, error: "work.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("work_answer_contact", { p_response_id: responseId, p_accept: accept, p_phone: phone.trim() || null });
  return error ? { ok: false, error: errKey(error) } : done();
}

export async function withdraw(responseId: string): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("work_withdraw", { p_response_id: responseId });
  return error ? { ok: false, error: errKey(error) } : done();
}

export async function confirmHired(responseId: string): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("work_confirm_hired", { p_response_id: responseId });
  return error ? { ok: false, error: errKey(error) } : done();
}

const reportSchema = z.object({
  targetKind: z.enum(["offer", "profile", "business"]),
  targetId: z.string().uuid(),
  reason: z.string().min(1).max(80),
  details: z.string().trim().max(500).optional(),
});

export async function report(input: unknown): Promise<Result> {
  const v = reportSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "work.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.from("reports").insert({
    target_kind: v.data.targetKind, target_id: v.data.targetId, reason: v.data.reason, details: v.data.details || null,
  });
  if (error?.code === "23505") return { ok: false, error: "work.err.alreadyReported" };
  return error ? { ok: false, error: errKey(error) } : { ok: true };
}

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic"];
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "application/pdf": "pdf" };

/** Foto de um trabalho feito (até 6), no bucket privado trabalho-fotos/<user_id>/. */
export async function uploadPhoto(formData: FormData): Promise<Result> {
  const me = await getAccess();
  const file = formData.get("photo");
  if (!me || !(file instanceof File) || file.size === 0) return { ok: false, error: "work.err.invalid" };
  if (!IMAGE_TYPES.includes(file.type) || file.size > 10 * 1024 * 1024) return { ok: false, error: "work.err.file" };
  const supabase = await createClient();
  const { count } = await supabase.from("worker_photos").select("id", { count: "exact", head: true }).eq("worker_id", me.userId);
  if ((count ?? 0) >= MAX_WORK_PHOTOS) return { ok: false, error: "work.err.tooManyPhotos" };
  const path = `${me.userId}/${crypto.randomUUID()}.${EXT[file.type]}`;
  const { error: upErr } = await supabase.storage.from("trabalho-fotos").upload(path, file, { contentType: file.type });
  if (upErr) return { ok: false, error: "work.err.file" };
  const { error } = await supabase.from("worker_photos").insert({ worker_id: me.userId, path, sort_order: count ?? 0 });
  if (error) {
    await supabase.storage.from("trabalho-fotos").remove([path]);
    return { ok: false, error: errKey(error) };
  }
  return done();
}

export async function deletePhoto(id: string): Promise<Result> {
  const supabase = await createClient();
  const { data } = await supabase.from("worker_photos").delete().eq("id", id).select("path").maybeSingle();
  if (data?.path) await supabase.storage.from("trabalho-fotos").remove([data.path]);
  return done();
}

/** Certificado da formação de segurança (opcional), no bucket privado trabalho-docs. */
export async function uploadSafetyCertificate(formData: FormData): Promise<Result> {
  const me = await getAccess();
  const file = formData.get("certificate");
  if (!me || !(file instanceof File) || file.size === 0) return { ok: false, error: "work.err.invalid" };
  if (![...IMAGE_TYPES, "application/pdf"].includes(file.type) || file.size > 10 * 1024 * 1024) return { ok: false, error: "work.err.file" };
  const supabase = await createClient();
  const path = `${me.userId}/safety-${Date.now()}.${EXT[file.type]}`;
  const { error: upErr } = await supabase.storage.from("trabalho-docs").upload(path, file, { contentType: file.type });
  if (upErr) return { ok: false, error: "work.err.file" };
  const { data: old } = await supabase.from("worker_profiles").select("safety_training_file").eq("user_id", me.userId).single();
  const { error } = await supabase.from("worker_profiles").update({ safety_training_file: path, safety_training: true }).eq("user_id", me.userId);
  if (error) return { ok: false, error: errKey(error) };
  if (old?.safety_training_file) await supabase.storage.from("trabalho-docs").remove([old.safety_training_file]);
  return done();
}

/**
 * "Apagar tudo" (confirmação dupla no ecrã): apaga o CV, as fotos e o certificado. Se a pessoa não tiver mais
 * nenhum papel na plataforma, apaga também a conta (service role, só no servidor). Fica em audit_log.
 */
export async function deleteEverything(confirmation: string): Promise<Result> {
  const me = await getAccess();
  if (!me || confirmation !== "delete") return { ok: false, error: "work.err.invalid" };
  const supabase = await createClient();
  const res = await deleteWorkerData(supabase, me.userId, me.access.isSuperadmin);
  if (!res.ok) return { ok: false, error: errKey(res.error) };
  await supabase.auth.signOut();
  redirect("/trabalho?apagado=1");
}
