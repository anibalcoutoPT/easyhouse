"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { QUOTE_LINE_STATES, budgetRanges, reviewScoresSchema } from "@easyhouse/shared";
import { getCatalog } from "@/lib/catalog";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n";
import { getMyFamily } from "@/lib/build/data";

// Ações de Construir. As regras (quem pode, que estado segue, totais) vivem na BD: funções
// create_build_quote_request, submit_build_quote, accept_build_quote, send_family_message, set_family_task_done,
// book_mediator_call, attach_family_document, submit_eco_offer, record_builder_view, e RLS.
// Os erros voltam como chaves de i18n (build.err.*).

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const errKey = (e: unknown): string => {
  const msg = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String(e.message) : "";
  return msg.startsWith("build.err.") ? msg : "build.err.generic";
};

const revalidateBuild = () => revalidatePath("/construir", "layout");

const requestSchema = z.object({
  builderId: z.string().uuid(),
  typology: z.string().min(1).max(40), // item ativo da lista "Tipologias" (verificado na BD)
  areaM2: z.coerce.number().int(),
  solution: z.string().max(40),
  budget: z.string().min(1).max(40), // key do escalão (lista "Escalões de orçamento")
});

/** Pedir orçamento (pedidoForm → Enviar pedido). */
export async function requestQuote(input: z.input<typeof requestSchema>): Promise<ActionResult<{ ref: string }>> {
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "build.err.invalid" };
  const v = parsed.data;
  if (v.areaM2 < 20 || v.areaM2 > 400) return { ok: false, error: "build.err.area" };
  // O pedido guarda os valores do escalão no momento em que é feito.
  const range = budgetRanges(await getCatalog()).find((r) => r.key === v.budget);
  if (!range) return { ok: false, error: "build.err.invalid" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_build_quote_request", {
    p_builder_id: v.builderId,
    p_typology: v.typology,
    p_area_m2: v.areaM2,
    p_solution: v.solution,
    p_budget_min_cents: range.min,
    p_budget_max_cents: range.max,
  });
  if (error || !data) return { ok: false, error: errKey(error) };
  revalidateBuild();
  return { ok: true, ref: (data as { ref: string }).ref };
}

/** Uma família abriu o perfil (Visualizações (30 dias) no painel do construtor). */
export async function recordBuilderView(builderId: string): Promise<void> {
  if (!z.string().uuid().safeParse(builderId).success) return;
  const supabase = await createClient();
  await supabase.rpc("record_builder_view", { p_builder_id: builderId });
}

const quoteSchema = z.object({
  requestId: z.string().uuid(),
  weeks: z.coerce.number().int().min(1).max(260),
  lines: z.array(z.object({
    chapter_key: z.string().max(40),
    state: z.enum(QUOTE_LINE_STATES),
    amountEur: z.coerce.number().min(0).max(10_000_000),
  })).length(20),
});

/** Orçamento normalizado (orcForm → Enviar orçamento). O total é calculado na BD. */
export async function submitQuote(input: z.input<typeof quoteSchema>): Promise<ActionResult> {
  const parsed = quoteSchema.safeParse(input);
  if (!parsed.success) {
    const states = (input.lines ?? []).some((l) => !QUOTE_LINE_STATES.includes(l.state as never));
    return { ok: false, error: states ? "build.err.chapters" : "build.err.invalid" };
  }
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_build_quote", {
    p_request_id: v.requestId,
    p_weeks: v.weeks,
    p_lines: v.lines.map((l) => ({ chapter_key: l.chapter_key, state: l.state, amount_cents: Math.round(l.amountEur * 100) })),
  });
  if (error) return { ok: false, error: errKey(error) };
  revalidateBuild();
  return { ok: true };
}

/** Aceitar um orçamento recebido. */
export async function acceptQuote(requestId: string): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(requestId).success) return { ok: false, error: "build.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_build_quote", { p_request_id: requestId });
  if (error) return { ok: false, error: errKey(error) };
  revalidateBuild();
  return { ok: true };
}

/** "Rever com a Helena": mensagem à mediadora sobre um orçamento (revHelena). */
export async function reviewWithMediator(requestId: string): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(requestId).success) return { ok: false, error: "build.err.invalid" };
  const supabase = await createClient();
  const { data: req } = await supabase.from("quote_requests").select("ref").eq("id", requestId).maybeSingle();
  if (!req) return { ok: false, error: "build.err.notFound" };
  const t = await getT();
  const { error } = await supabase.rpc("send_family_message", { p_body: t("build.msg.reviewQuote", { ref: req.ref, name: (await getMyFamily())?.mediator?.name.split(" ")[0] ?? "" }) });
  if (error) return { ok: false, error: errKey(error) };
  revalidateBuild();
  return { ok: true };
}

/** "Pedir opinião à Helena" na comparação de construtores (pedirOpiniao). */
export async function askMediatorOpinion(builderIds: string[]): Promise<ActionResult> {
  const ids = z.array(z.string().uuid()).min(2).max(4).safeParse(builderIds);
  if (!ids.success) return { ok: false, error: "build.err.invalid" };
  const supabase = await createClient();
  const { data } = await supabase.from("builders").select("id, trading_name").in("id", ids.data);
  if (!data || data.length < 2) return { ok: false, error: "build.err.notFound" };
  const names = ids.data.map((id) => data.find((b) => b.id === id)?.trading_name).filter(Boolean).join(", ");
  const t = await getT();
  const { error } = await supabase.rpc("send_family_message", { p_body: t("build.msg.compare", { names, name: (await getMyFamily())?.mediator?.name.split(" ")[0] ?? "" }) });
  if (error) return { ok: false, error: errKey(error) };
  revalidateBuild();
  return { ok: true };
}

/** Próximos passos: a família marca a sua tarefa como feita. */
export async function setTaskDone(taskId: string, done: boolean): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(taskId).success) return { ok: false, error: "build.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_family_task_done", { p_task_id: taskId, p_done: !!done });
  if (error) return { ok: false, error: errKey(error) };
  revalidateBuild();
  return { ok: true };
}

const callSchema = z.object({ startsAt: z.string().datetime({ offset: true }), subject: z.string().trim().min(1).max(200) });

/** Marcar chamada com a mediadora (chamadaForm). */
export async function bookCall(input: z.input<typeof callSchema>): Promise<ActionResult> {
  const parsed = callSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "build.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("book_mediator_call", { p_starts_at: parsed.data.startsAt, p_subject: parsed.data.subject });
  if (error) return { ok: false, error: errKey(error) };
  revalidateBuild();
  return { ok: true };
}

const docSchema = z.object({
  typeKey: z.string().regex(/^[a-z_]+$/).max(40),
  fileKey: z.string().min(3).max(400),
  fileName: z.string().min(1).max(200),
});

/** Carregar um documento: o ficheiro já foi para o Storage privado; aqui fica registado como "Enviado". */
export async function attachDocument(input: z.input<typeof docSchema>): Promise<ActionResult> {
  const parsed = docSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "build.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("attach_family_document", {
    p_type_key: parsed.data.typeKey,
    p_file_key: parsed.data.fileKey,
    p_file_name: parsed.data.fileName,
  });
  if (error) return { ok: false, error: errKey(error) };
  revalidateBuild();
  return { ok: true };
}

const profileSchema = z.object({
  nextStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  ongoing: z.coerce.number().int().min(0).max(500),
  team: z.coerce.number().int().min(1).max(5000),
  minEur: z.coerce.number().int().min(1).max(100_000),
  maxEur: z.coerce.number().int().min(1).max(100_000),
});

/** Perfil e capacidade (perfilSave). Só disponibilidade e preços; o resto é guardado pela BD. */
export async function saveBuilderProfile(input: z.input<typeof profileSchema>): Promise<ActionResult> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "build.err.invalid" };
  const v = parsed.data;
  if (!(v.minEur < v.maxEur)) return { ok: false, error: "build.err.minMax" };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const { data: m } = await supabase.from("builder_members").select("builder_id").eq("user_id", auth.user?.id ?? "").maybeSingle();
  if (!m) return { ok: false, error: "build.err.notBuilder" };
  const { error, count } = await supabase
    .from("builders")
    .update({
      next_start_date: v.nextStart,
      ongoing_works: v.ongoing,
      team_size: v.team,
      price_min_m2_cents: v.minEur * 100,
      price_max_m2_cents: v.maxEur * 100,
    }, { count: "exact" })
    .eq("id", m.builder_id);
  if (error) return { ok: false, error: error.code === "23514" ? "build.err.minMax" : errKey(error) };
  if (!count) return { ok: false, error: "build.err.notBuilder" };
  revalidateBuild();
  return { ok: true };
}

const ecoSchema = z.object({
  solution: z.string().max(40),
  typologies: z.string().trim().min(1).max(120),
  priceEur: z.coerce.number().int().min(1).max(100_000),
  precert: z.boolean(),
  checklist: z.boolean(),
  materials: z.boolean(),
});

/** Nova oferta ECO (ecoSub). */
export async function submitEcoOffer(input: z.input<typeof ecoSchema>): Promise<ActionResult<{ ref: string }>> {
  const parsed = ecoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "build.err.invalid" };
  const v = parsed.data;
  if (!(v.precert && v.checklist && v.materials)) return { ok: false, error: "build.err.ecoRequirements" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_eco_offer", {
    p_solution: v.solution,
    p_typologies: v.typologies,
    p_price_m2_cents: v.priceEur * 100,
    p_has_precert: v.precert,
    p_has_checklist: v.checklist,
    p_has_materials: v.materials,
  });
  if (error || !data) return { ok: false, error: errKey(error) };
  revalidateBuild();
  return { ok: true, ref: (data as { ref: string }).ref };
}

const reviewSchema = z.object({
  requestId: z.string().uuid(),
  scores: reviewScoresSchema, // critérios da lista "Critérios de avaliação do construtor"
  body: z.string().max(2000).default(""),
});

/** Avaliar o construtor (avalForm), depois de aceitar o orçamento. */
export async function submitBuilderReview(input: z.input<typeof reviewSchema>): Promise<ActionResult> {
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "build.err.invalid" };
  const v = parsed.data;
  const supabase = await createClient();
  const { data: req } = await supabase.from("quote_requests").select("builder_id").eq("id", v.requestId).maybeSingle();
  if (!req) return { ok: false, error: "build.err.notFound" };
  // builder_id, autor e estado são definidos pela BD (trigger builder_reviews_before_insert).
  const { error } = await supabase.from("builder_reviews").insert({
    builder_id: req.builder_id,
    quote_request_id: v.requestId,
    scores: v.scores,
    body: v.body.trim() || null,
  });
  if (error) return { ok: false, error: error.code === "23505" ? "build.err.alreadyReviewed" : errKey(error) };
  revalidateBuild();
  return { ok: true };
}
