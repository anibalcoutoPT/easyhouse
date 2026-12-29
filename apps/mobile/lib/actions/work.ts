import type { ProfileForm } from "@easyhouse/shared";
import { supabase } from "@/lib/supabase";
import { currentUser } from "@/lib/data/me";
import { apiFetch, API_ERROR_MESSAGE } from "@/lib/api";
import { uniqueName, uploadFile, type PickedFile } from "@/lib/upload";

// Ações de quem procura trabalho na app: as mesmas de apps/web/src/app/trabalho/actions.ts. As regras vivem na BD
// (work_* e RLS). Criar conta nova e "Apagar tudo" passam pela API da web (precisam da service role, só no servidor).

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: `${string}.${string}` };

function errKey(e: { message?: string; code?: string } | null | undefined): `${string}.${string}` {
  const m = e?.message ?? "";
  const hit = m.match(/(work|catalog|auth)\.err\.[A-Za-z]+/);
  if (hit) return hit[0] as `${string}.${string}`;
  if (e?.code === "42501") return "work.err.forbidden";
  if (/network|fetch|abort|timeout/i.test(m)) return "mobile.loadError";
  return "work.err.generic";
}
const res = (error: { message?: string; code?: string } | null): Result => (error ? { ok: false, error: errKey(error) } : { ok: true });

/** Fim do percurso: com sessão grava o CV aqui; sem sessão a API da web cria a conta e o CV, e a app entra a seguir. */
export async function finishOnboarding(input: ProfileForm & { consent: true; suggestion?: string; account?: { name: string; email: string; password: string } }, locale: string): Promise<Result<{ confirmEmail: boolean }>> {
  const me = await currentUser();
  if (me) {
    const { suggestion, account: _a, ...p } = input;
    const { error } = await supabase.rpc("work_save_profile", { p });
    if (error) return { ok: false, error: errKey(error) };
    await supabase.from("profiles").update({ locale, gdpr_consent_at: new Date().toISOString() }).eq("id", me.id);
    if (suggestion) await supabase.rpc("catalog_suggest", { p_list_key: "trades", p_text: suggestion, p_lang: locale });
    return { ok: true, confirmEmail: false };
  }
  if (!input.account) return { ok: false, error: "work.err.invalid" };
  const api = await apiFetch<{ ok: boolean; error?: string; confirmEmail?: boolean }>("/api/trabalho/registo", { body: { ...input, locale } });
  if (!api.ok) {
    if (api.error === "http" && api.status === 400) return { ok: false, error: "work.err.invalid" };
    return { ok: false, error: API_ERROR_MESSAGE[api.error] };
  }
  if (!api.data.ok) return { ok: false, error: (api.data.error ?? "work.err.generic") as `${string}.${string}` };
  if (api.data.confirmEmail) return { ok: true, confirmEmail: true };
  const { error } = await supabase.auth.signInWithPassword({ email: input.account.email, password: input.account.password });
  return error ? { ok: true, confirmEmail: true } : { ok: true, confirmEmail: false };
}

export async function saveCv(p: ProfileForm): Promise<Result> {
  const { error } = await supabase.rpc("work_save_profile", { p });
  return res(error);
}

export async function setVisible(visible: boolean): Promise<Result> {
  const { error } = await supabase.rpc("work_set_visible", { p_visible: visible });
  return res(error);
}

export async function suggestTrade(text: string, locale: string): Promise<Result> {
  const v = text.trim();
  if (v.length < 2 || v.length > 80) return { ok: false, error: "catalog.err.invalid" };
  const { error } = await supabase.rpc("catalog_suggest", { p_list_key: "trades", p_text: v, p_lang: locale });
  return res(error);
}

export async function expressInterest(offerId: string): Promise<Result> {
  const { error } = await supabase.rpc("work_express_interest", { p_offer_id: offerId });
  return res(error);
}

export async function answerContact(responseId: string, accept: boolean, phone: string): Promise<Result> {
  const { error } = await supabase.rpc("work_answer_contact", { p_response_id: responseId, p_accept: accept, p_phone: phone.trim() || null });
  return res(error);
}

export async function withdraw(responseId: string): Promise<Result> {
  const { error } = await supabase.rpc("work_withdraw", { p_response_id: responseId });
  return res(error);
}

export async function confirmHired(responseId: string): Promise<Result> {
  const { error } = await supabase.rpc("work_confirm_hired", { p_response_id: responseId });
  return res(error);
}

export async function report(targetId: string, reason: string, details: string): Promise<Result> {
  const { error } = await supabase.from("reports").insert({
    target_kind: "offer", target_id: targetId, reason, details: details.trim().slice(0, 500) || null,
  });
  if (error?.code === "23505") return { ok: false, error: "work.err.alreadyReported" };
  return res(error);
}

const EXT_OF: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "application/pdf": "pdf" };

/** Foto de um trabalho feito, no bucket privado trabalho-fotos/<user_id>/ (o limite de 6 é da BD). */
export async function uploadPhoto(file: PickedFile, sortOrder: number): Promise<Result> {
  const me = await currentUser();
  const ext = EXT_OF[file.mimeType];
  if (!me || !ext || ext === "pdf") return { ok: false, error: "work.err.file" };
  const path = `${me.id}/${uniqueName(ext)}`;
  if (await uploadFile("trabalho-fotos", path, file)) return { ok: false, error: "work.err.file" };
  const { error } = await supabase.from("worker_photos").insert({ worker_id: me.id, path, sort_order: sortOrder });
  if (error) {
    await supabase.storage.from("trabalho-fotos").remove([path]);
    return { ok: false, error: errKey(error) };
  }
  return { ok: true };
}

export async function deletePhoto(id: string): Promise<Result> {
  const { data } = await supabase.from("worker_photos").delete().eq("id", id).select("path").maybeSingle();
  if (data?.path) await supabase.storage.from("trabalho-fotos").remove([data.path]);
  return { ok: true };
}

/** Certificado da formação de segurança (opcional), no bucket privado trabalho-docs. */
export async function uploadSafetyCertificate(file: PickedFile): Promise<Result> {
  const me = await currentUser();
  const ext = EXT_OF[file.mimeType];
  if (!me || !ext) return { ok: false, error: "work.err.file" };
  const path = `${me.id}/safety-${uniqueName(ext)}`;
  if (await uploadFile("trabalho-docs", path, file)) return { ok: false, error: "work.err.file" };
  const { data: old } = await supabase.from("worker_profiles").select("safety_training_file").eq("user_id", me.id).single();
  const { error } = await supabase.from("worker_profiles").update({ safety_training_file: path, safety_training: true }).eq("user_id", me.id);
  if (error) return { ok: false, error: errKey(error) };
  if (old?.safety_training_file) await supabase.storage.from("trabalho-docs").remove([old.safety_training_file]);
  return { ok: true };
}

/** "Descarregar os meus dados": o mesmo JSON da web (work_my_data), para partilhar a partir do telemóvel. */
export async function myDataJson(): Promise<Result<{ json: string }>> {
  const { data, error } = await supabase.rpc("work_my_data");
  if (error) return { ok: false, error: errKey(error) };
  return { ok: true, json: JSON.stringify(data, null, 2) };
}

/** "Apagar tudo": na API da web (a conta só se apaga no servidor). Depois termina a sessão. */
export async function deleteEverything(): Promise<Result<{ accountDeleted: boolean }>> {
  const api = await apiFetch<{ ok: boolean; accountDeleted?: boolean; error?: string }>("/api/trabalho/apagar", { body: { confirmation: "delete" } });
  if (!api.ok) return { ok: false, error: API_ERROR_MESSAGE[api.error] };
  await supabase.auth.signOut();
  return { ok: true, accountDeleted: Boolean(api.data.accountDeleted) };
}
