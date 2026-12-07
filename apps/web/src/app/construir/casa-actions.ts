"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

// Ações da Casa Garantida, da fiscal e da mediadora. As regras (quem pode, estados, valores da caução,
// mensagem automática) vivem na BD: request_inspection, approve_stage, request_corrections, open_sos_case,
// send_family_message, send_mediator_message, mark_*_messages_read, create_family_task, advance_family_stage,
// clear_family_alert. Os erros voltam como chaves de i18n (build.err.*).

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const errKey = (e: unknown): string => {
  const msg = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String(e.message) : "";
  return msg.startsWith("build.err.") ? msg : "build.err.generic";
};
const uuid = z.string().uuid();
const body = z.string().trim().min(1).max(4000);
const revalidateBuild = () => revalidatePath("/construir", "layout");

/** Construtor: Pedir vistoria (pedirVist). */
export async function requestInspection(stageId: string): Promise<ActionResult> {
  if (!uuid.safeParse(stageId).success) return { ok: false, error: "build.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("request_inspection", { p_stage_id: stageId });
  if (error) return { ok: false, error: errKey(error) };
  revalidateBuild();
  return { ok: true };
}

const decisionSchema = z.object({
  inspectionId: uuid,
  checklist: z.array(z.boolean()).min(1).max(10),
  assessment: z.string().max(4000),
  photos: z.array(z.string().min(3).max(400)).max(20).default([]),
});

/** Fiscal: Aprovar etapa (vAprovar). Devolve o valor libertado. */
export async function approveStage(input: z.input<typeof decisionSchema>): Promise<ActionResult<{ releasedCents: number }>> {
  const parsed = decisionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "build.err.invalid" };
  const v = parsed.data;
  if (v.checklist.some((c) => !c)) return { ok: false, error: "build.err.checklist" };
  if (!v.assessment.trim()) return { ok: false, error: "build.err.assessment" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("approve_stage", {
    p_inspection_id: v.inspectionId, p_checklist: v.checklist, p_assessment: v.assessment, p_photos: v.photos,
  });
  if (error) return { ok: false, error: errKey(error) };
  revalidatePath("/", "layout");
  return { ok: true, releasedCents: Number(data) };
}

/** Fiscal: Pedir correções (vCorr). */
export async function requestCorrections(input: z.input<typeof decisionSchema>): Promise<ActionResult> {
  const parsed = decisionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "build.err.invalid" };
  const v = parsed.data;
  if (!v.assessment.trim()) return { ok: false, error: "build.err.assessment" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("request_corrections", {
    p_inspection_id: v.inspectionId, p_checklist: v.checklist, p_assessment: v.assessment, p_photos: v.photos,
  });
  if (error) return { ok: false, error: errKey(error) };
  revalidateBuild();
  return { ok: true };
}

/** Família: SOS Obra (sos). Cria o caso de apoio e avisa a mediadora. */
export async function openSos(text: string): Promise<ActionResult<{ ref: string }>> {
  const parsed = body.safeParse(text);
  if (!parsed.success) return { ok: false, error: "build.err.sosEmpty" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("open_sos_case", { p_body: parsed.data });
  if (error || !data) return { ok: false, error: errKey(error) };
  revalidateBuild();
  return { ok: true, ref: String(data) };
}

/** Família: escrever à mediadora (medf). */
export async function sendToMediator(text: string): Promise<ActionResult> {
  const parsed = body.safeParse(text);
  if (!parsed.success) return { ok: false, error: "build.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("send_family_message", { p_body: parsed.data });
  if (error) return { ok: false, error: errKey(error) };
  revalidateBuild();
  return { ok: true };
}

/** Mediadora: responder à família (medr, medReply). */
export async function sendToFamily(familyId: string, text: string): Promise<ActionResult> {
  const parsed = body.safeParse(text);
  if (!uuid.safeParse(familyId).success || !parsed.success) return { ok: false, error: "build.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("send_mediator_message", { p_family_id: familyId, p_body: parsed.data });
  if (error) return { ok: false, error: errKey(error) };
  revalidateBuild();
  return { ok: true };
}

/** Abrir a conversa marca como lidas as mensagens do outro lado (badges). */
export async function markConversationRead(familyId?: string): Promise<void> {
  const supabase = await createClient();
  if (familyId) {
    if (!uuid.safeParse(familyId).success) return;
    await supabase.rpc("mark_mediator_messages_read", { p_family_id: familyId });
  } else {
    await supabase.rpc("mark_family_messages_read");
  }
  revalidateBuild();
}

const taskSchema = z.object({
  familyId: uuid,
  title: z.string().trim().min(1).max(200),
  owner: z.enum(["family", "mediator"]),
  due: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal("")),
});

/** Mediadora: Nova tarefa (tarefaForm). Aparece nos Próximos passos e no badge do Início da família. */
export async function createTask(input: z.input<typeof taskSchema>): Promise<ActionResult> {
  const parsed = taskSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "build.err.taskTitle" };
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_family_task", {
    p_family_id: v.familyId, p_title: v.title, p_owner: v.owner, p_due: (v.due || null) as string,
  });
  if (error) return { ok: false, error: errKey(error) };
  revalidateBuild();
  return { ok: true };
}

/** Mediadora: Avançar fase. */
export async function advanceStage(familyId: string): Promise<ActionResult> {
  if (!uuid.safeParse(familyId).success) return { ok: false, error: "build.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("advance_family_stage", { p_family_id: familyId });
  if (error) return { ok: false, error: errKey(error) };
  revalidateBuild();
  return { ok: true };
}

/** Mediadora: Marcar alerta tratado. */
export async function clearAlert(familyId: string): Promise<ActionResult> {
  if (!uuid.safeParse(familyId).success) return { ok: false, error: "build.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("clear_family_alert", { p_family_id: familyId });
  if (error) return { ok: false, error: errKey(error) };
  revalidateBuild();
  return { ok: true };
}
