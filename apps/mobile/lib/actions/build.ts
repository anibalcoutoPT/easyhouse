import type { BudgetRange, ReviewScores, Typology } from "@easyhouse/shared";
import { supabase } from "@/lib/supabase";
import { errKey } from "@/lib/errors";

// Ações de Construir e da Casa Garantida na app: as mesmas de apps/web/src/app/construir/actions.ts e
// casa-actions.ts, com a sessão do utilizador. As regras vivem na BD (create_build_quote_request,
// accept_build_quote, send_family_message, set_family_task_done, book_mediator_call, attach_family_document,
// request_inspection, approve_stage, request_corrections, open_sos_case, send_mediator_message,
// mark_*_messages_read, create_family_task, advance_family_stage, clear_family_alert, e RLS).

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: `${string}.${string}` };
const fail = (e: unknown): { ok: false; error: `${string}.${string}` } => ({ ok: false, error: errKey(e, "build.err.generic") });
const done = (error: unknown): ActionResult => (error ? fail(error) : { ok: true });

/** Pedir orçamento (pedidoForm → Enviar pedido). */
export async function requestQuote(v: { builderId: string; typology: Typology; areaM2: number; solution: string; budget: BudgetRange | undefined }): Promise<ActionResult<{ ref: string }>> {
  if (!Number.isInteger(v.areaM2) || v.areaM2 < 20 || v.areaM2 > 400) return { ok: false, error: "build.err.area" };
  const range = v.budget; // escalão escolhido da lista "Escalões de orçamento"
  if (!range) return { ok: false, error: "build.err.invalid" };
  const { data, error } = await supabase.rpc("create_build_quote_request", {
    p_builder_id: v.builderId, p_typology: v.typology, p_area_m2: v.areaM2, p_solution: v.solution,
    p_budget_min_cents: range.min, p_budget_max_cents: range.max,
  });
  if (error || !data) return fail(error);
  return { ok: true, ref: (data as { ref: string }).ref };
}

/** Uma família abriu o perfil (visualizações no painel do construtor). */
export async function recordBuilderView(builderId: string): Promise<void> {
  await supabase.rpc("record_builder_view", { p_builder_id: builderId });
}

export async function acceptQuote(requestId: string): Promise<ActionResult> {
  const { error } = await supabase.rpc("accept_build_quote", { p_request_id: requestId });
  return done(error);
}

/** Mensagem à mediadora (Rever com a Helena, Pedir opinião, escrever na conversa). O texto já vem traduzido. */
export async function sendToMediator(text: string): Promise<ActionResult> {
  const body = text.trim();
  if (!body || body.length > 4000) return { ok: false, error: "build.err.invalid" };
  const { error } = await supabase.rpc("send_family_message", { p_body: body });
  return done(error);
}

export async function setTaskDone(taskId: string, isDone: boolean): Promise<ActionResult> {
  const { error } = await supabase.rpc("set_family_task_done", { p_task_id: taskId, p_done: isDone });
  return done(error);
}

/** Marcar chamada com a mediadora (chamadaForm). */
export async function bookCall(startsAt: Date, subject: string): Promise<ActionResult> {
  if (!subject.trim() || subject.length > 200 || Number.isNaN(startsAt.getTime())) return { ok: false, error: "build.err.invalid" };
  const { error } = await supabase.rpc("book_mediator_call", { p_starts_at: startsAt.toISOString(), p_subject: subject.trim() });
  return done(error);
}

/** Carregar um documento: o ficheiro já foi para o Storage privado; aqui fica registado como "Enviado". */
export async function attachDocument(typeKey: string, fileKey: string, fileName: string): Promise<ActionResult> {
  const { error } = await supabase.rpc("attach_family_document", { p_type_key: typeKey, p_file_key: fileKey, p_file_name: fileName.slice(0, 200) });
  return done(error);
}

/** Avaliar o construtor (avalForm), depois de aceitar o orçamento. */
export async function submitBuilderReview(v: { requestId: string; scores: ReviewScores; body: string }): Promise<ActionResult> {
  const { data: req } = await supabase.from("quote_requests").select("builder_id").eq("id", v.requestId).maybeSingle();
  if (!req) return { ok: false, error: "build.err.notFound" };
  const { error } = await supabase.from("builder_reviews").insert({
    builder_id: req.builder_id, quote_request_id: v.requestId,
    scores: v.scores, // critérios da lista; a BD verifica que são exatamente os ativos
    body: v.body.trim().slice(0, 2000) || null,
  });
  if (error?.code === "23505") return { ok: false, error: "build.err.alreadyReviewed" };
  return done(error);
}

/** Construtor: Pedir vistoria (pedirVist). */
export async function requestInspection(stageId: string): Promise<ActionResult> {
  const { error } = await supabase.rpc("request_inspection", { p_stage_id: stageId });
  return done(error);
}

type Decision = { inspectionId: string; checklist: boolean[]; assessment: string; photos: string[] };

/** Fiscal: Aprovar etapa (vAprovar). Devolve o valor libertado. */
export async function approveStage(v: Decision): Promise<ActionResult<{ releasedCents: number }>> {
  if (v.checklist.some((c) => !c)) return { ok: false, error: "build.err.checklist" };
  if (!v.assessment.trim()) return { ok: false, error: "build.err.assessment" };
  const { data, error } = await supabase.rpc("approve_stage", {
    p_inspection_id: v.inspectionId, p_checklist: v.checklist, p_assessment: v.assessment.slice(0, 4000), p_photos: v.photos.slice(0, 20),
  });
  if (error) return fail(error);
  return { ok: true, releasedCents: Number(data) };
}

/** Fiscal: Pedir correções (vCorr). */
export async function requestCorrections(v: Decision): Promise<ActionResult> {
  if (!v.assessment.trim()) return { ok: false, error: "build.err.assessment" };
  const { error } = await supabase.rpc("request_corrections", {
    p_inspection_id: v.inspectionId, p_checklist: v.checklist, p_assessment: v.assessment.slice(0, 4000), p_photos: v.photos.slice(0, 20),
  });
  return done(error);
}

/** Família: SOS Obra. Cria o caso de apoio e avisa a mediadora. */
export async function openSos(text: string): Promise<ActionResult<{ ref: string }>> {
  const body = text.trim();
  if (!body) return { ok: false, error: "build.err.sosEmpty" };
  const { data, error } = await supabase.rpc("open_sos_case", { p_body: body.slice(0, 4000) });
  if (error || !data) return fail(error);
  return { ok: true, ref: String(data) };
}

/** Mediadora: responder à família. */
export async function sendToFamily(familyId: string, text: string): Promise<ActionResult> {
  const body = text.trim();
  if (!body || body.length > 4000) return { ok: false, error: "build.err.invalid" };
  const { error } = await supabase.rpc("send_mediator_message", { p_family_id: familyId, p_body: body });
  return done(error);
}

/** Abrir a conversa marca como lidas as mensagens do outro lado (badges). */
export async function markConversationRead(familyId?: string): Promise<void> {
  if (familyId) await supabase.rpc("mark_mediator_messages_read", { p_family_id: familyId });
  else await supabase.rpc("mark_family_messages_read");
}

/** Mediadora: Nova tarefa. */
export async function createTask(v: { familyId: string; title: string; owner: "family" | "mediator"; due: string }): Promise<ActionResult> {
  if (!v.title.trim() || v.title.length > 200) return { ok: false, error: "build.err.taskTitle" };
  if (v.due && !/^\d{4}-\d{2}-\d{2}$/.test(v.due)) return { ok: false, error: "build.err.invalid" };
  const { error } = await supabase.rpc("create_family_task", {
    p_family_id: v.familyId, p_title: v.title.trim(), p_owner: v.owner, p_due: v.due || null,
  });
  return done(error);
}

export async function advanceStage(familyId: string): Promise<ActionResult> {
  const { error } = await supabase.rpc("advance_family_stage", { p_family_id: familyId });
  return done(error);
}

export async function clearAlert(familyId: string): Promise<ActionResult> {
  const { error } = await supabase.rpc("clear_family_alert", { p_family_id: familyId });
  return done(error);
}
