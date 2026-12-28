"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

// Ações da gestão da obra (construtor, família). Quem pode o quê está na BD: RLS (is_work_manager,
// is_work_writable, is_builder_pro) e funções (send_change_order, decide_change_order, create_external_project).
// Erros devolvidos como chaves de i18n (site.err.*, plan.err.*, build.err.*).

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const errKey = (e: unknown): string => {
  const o = (typeof e === "object" && e ? e : {}) as { message?: string; code?: string };
  const hit = (o.message ?? (e instanceof Error ? e.message : "")).match(/(site|plan|build)\.err\.[A-Za-z]+/);
  if (hit) return hit[0];
  if (o.code === "42501") return "site.err.readOnly";
  return "site.err.generic";
};
const uuid = z.string().uuid();
// Capítulo e tipo de despesa: keys das listas "Capítulos do orçamento" e "Categorias de custo" (a BD valida).
const chapter = z.string().min(1).max(40);
const revalidate = () => revalidatePath("/construir", "layout");

const expenseSchema = z.object({
  workId: uuid,
  chapterKey: chapter,
  kind: z.string().min(1).max(40).default("material"),
  supplier: z.string().trim().max(120).nullable().default(null),
  supplierNif: z.string().regex(/^\d{9}$/).nullable().default(null),
  spentOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
  netCents: z.number().int().min(0).nullable().default(null),
  vatCents: z.number().int().min(0).nullable().default(null),
  totalCents: z.number().int().positive().max(1_000_000_000),
  receiptPath: z.string().max(300).nullable().default(null),
  source: z.enum(["manual", "photo"]).default("manual"),
});

/** Registar despesa (fica confirmada: o construtor já viu ou corrigiu os valores). */
export async function createExpense(input: z.input<typeof expenseSchema>): Promise<ActionResult> {
  const p = expenseSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "site.err.invalid" };
  const v = p.data;
  if (v.receiptPath && !v.receiptPath.startsWith(`${v.workId}/`)) return { ok: false, error: "site.err.invalid" };
  const coherent = v.netCents != null && v.vatCents != null && v.netCents + v.vatCents === v.totalCents;
  const supabase = await createClient();
  const { data: user } = await supabase.auth.getUser();
  const { error } = await supabase.from("expenses").insert({
    work_id: v.workId, chapter_key: v.chapterKey, kind: v.kind, supplier: v.supplier || null, supplier_nif: v.supplierNif,
    spent_on: v.spentOn ?? undefined, net_cents: coherent ? v.netCents : null, vat_cents: coherent ? v.vatCents : null,
    total_cents: v.totalCents, receipt_path: v.receiptPath, status: "confirmed", source: v.source, created_by: user.user?.id,
  });
  if (error) return { ok: false, error: errKey(error) };
  revalidate();
  return { ok: true };
}

export async function confirmExpense(id: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "site.err.invalid" };
  const supabase = await createClient();
  const { error, count } = await supabase.from("expenses").update({ status: "confirmed" }, { count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: error ? errKey(error) : "site.err.notFound" };
  revalidate();
  return { ok: true };
}

export async function deleteExpense(id: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "site.err.invalid" };
  const supabase = await createClient();
  const { error, count } = await supabase.from("expenses").delete({ count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: error ? errKey(error) : "site.err.notFound" };
  revalidate();
  return { ok: true };
}

export async function setEntryStatus(id: string, status: "seen" | "resolved"): Promise<ActionResult> {
  if (!uuid.safeParse(id).success || !["seen", "resolved"].includes(status)) return { ok: false, error: "site.err.invalid" };
  const supabase = await createClient();
  const { error, count } = await supabase.from("site_entries").update({ status }, { count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: error ? errKey(error) : "site.err.notFound" };
  revalidate();
  return { ok: true };
}

export async function setTodayTask(workId: string, task: string): Promise<ActionResult> {
  if (!uuid.safeParse(workId).success) return { ok: false, error: "site.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.from("site_works").update({ today_task: task.trim().slice(0, 200) || null }).eq("id", workId);
  if (error) return { ok: false, error: errKey(error) };
  revalidate();
  return { ok: true };
}

export async function setLabourChapter(workId: string, chapterKey: string): Promise<ActionResult> {
  if (!uuid.safeParse(workId).success || !chapter.safeParse(chapterKey).success) return { ok: false, error: "site.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.from("site_works").update({ labour_chapter_key: chapterKey }).eq("id", workId);
  if (error) return { ok: false, error: errKey(error) };
  revalidate();
  return { ok: true };
}

export async function setBudgetLine(workId: string, chapterKey: string, budgetCents: number): Promise<ActionResult> {
  if (!uuid.safeParse(workId).success || !chapter.safeParse(chapterKey).success || !Number.isInteger(budgetCents) || budgetCents < 0) {
    return { ok: false, error: "site.err.invalid" };
  }
  const supabase = await createClient();
  const { error, count } = await supabase.from("cost_plan_lines").update({ budget_cents: budgetCents }, { count: "exact" })
    .eq("work_id", workId).eq("chapter_key", chapterKey);
  if (error || !count) return { ok: false, error: error ? errKey(error) : "site.err.readOnly" };
  revalidate();
  return { ok: true };
}

const diarySchema = z.object({
  workId: uuid,
  workDone: z.string().max(2000),
  whoPresent: z.string().max(500),
  problems: z.string().max(1000),
  shared: z.boolean(),
  photos: z.array(z.object({ path: z.string().min(3).max(300), shared: z.boolean() })).max(60),
});

/** Diário de hoje (cria ou atualiza) e as fotos com o que a família vê. */
export async function saveDiary(input: z.input<typeof diarySchema>): Promise<ActionResult> {
  const p = diarySchema.safeParse(input);
  if (!p.success) return { ok: false, error: "site.err.invalid" };
  const v = p.data;
  if (v.photos.some((x) => !x.path.startsWith(`${v.workId}/`))) return { ok: false, error: "site.err.invalid" };
  const supabase = await createClient();
  const day = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Lisbon" });
  const { data, error } = await supabase.from("site_diary").upsert({
    work_id: v.workId, day, work_done: v.workDone.trim() || null, who_present: v.whoPresent.trim() || null,
    problems: v.problems.trim() || null, shared_with_family: v.shared,
  }, { onConflict: "work_id,day" }).select("id").single();
  if (error) return { ok: false, error: errKey(error) };
  await supabase.from("site_diary_photos").delete().eq("diary_id", data.id);
  if (v.photos.length) {
    const { error: pe } = await supabase.from("site_diary_photos")
      .insert(v.photos.map((x) => ({ diary_id: data.id, photo_path: x.path, shared: x.shared })));
    if (pe) return { ok: false, error: errKey(pe) };
  }
  revalidate();
  return { ok: true };
}

const changeOrderSchema = z.object({
  workId: uuid,
  description: z.string().trim().min(1).max(500),
  amountCents: z.number().int().positive().max(1_000_000_000),
  extraDays: z.number().int().min(0).max(365),
  chapterKey: chapter,
  photoPath: z.string().max(300).nullable().default(null),
});

/** Trabalho a mais: cria e envia à família (aviso na app e push). */
export async function sendChangeOrder(input: z.input<typeof changeOrderSchema>): Promise<ActionResult> {
  const p = changeOrderSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "site.err.invalid" };
  const v = p.data;
  if (v.photoPath && !v.photoPath.startsWith(`${v.workId}/`)) return { ok: false, error: "site.err.invalid" };
  const supabase = await createClient();
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase.from("change_orders").insert({
    work_id: v.workId, description: v.description, amount_cents: v.amountCents, extra_days: v.extraDays,
    chapter_key: v.chapterKey, photo_path: v.photoPath, created_by: user.user?.id,
  }).select("id").single();
  if (error) return { ok: false, error: errKey(error) };
  const { error: se } = await supabase.rpc("send_change_order", { p_id: data.id });
  if (se) return { ok: false, error: errKey(se) };
  revalidate();
  return { ok: true };
}

/** Família: Aprovar / Recusar. Ao aprovar, a BD atualiza contrato, prazo e plano de custos (audit_log). */
export async function decideChangeOrder(id: string, decision: "approved" | "refused", reason?: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success || !["approved", "refused"].includes(decision)) return { ok: false, error: "site.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_change_order", { p_id: id, p_decision: decision, p_reason: reason?.slice(0, 500) ?? null });
  if (error) return { ok: false, error: errKey(error) };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setCrewActive(id: string, active: boolean): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "site.err.invalid" };
  const supabase = await createClient();
  const { error, count } = await supabase.from("crew_members").update({ active }, { count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: error ? errKey(error) : "site.err.notFound" };
  revalidate();
  return { ok: true };
}

export async function setCrewAssignment(memberId: string, workId: string, on: boolean): Promise<ActionResult> {
  if (!uuid.safeParse(memberId).success || !uuid.safeParse(workId).success) return { ok: false, error: "site.err.invalid" };
  const supabase = await createClient();
  const { error } = on
    ? await supabase.from("crew_assignments").insert({ crew_member_id: memberId, work_id: workId })
    : await supabase.from("crew_assignments").delete().eq("crew_member_id", memberId).eq("work_id", workId);
  if (error && error.code !== "23505") return { ok: false, error: errKey(error) };
  revalidate();
  return { ok: true };
}

const externalSchema = z.object({
  name: z.string().trim().min(1).max(120),
  clientName: z.string().trim().max(120).default(""),
  address: z.string().trim().max(200).default(""),
  municipality: z.string().trim().max(80).default(""),
  valueCents: z.number().int().positive().max(10_000_000_000),
  startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
  dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
  stages: z.array(z.object({
    name: z.string().trim().min(1).max(80),
    pct: z.number().int().min(0).max(100),
    plannedEndOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
  })).min(1).max(20),
});

/** Nova obra externa (Pro). A BD recusa sem Pro (plan.err.proOnly). */
export async function createExternalProject(input: z.input<typeof externalSchema>): Promise<ActionResult<{ workId: string }>> {
  const p = externalSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "site.err.invalid" };
  const v = p.data;
  if (v.stages.reduce((a, s) => a + s.pct, 0) !== 100) return { ok: false, error: "site.err.stagesPct" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_external_project", {
    p_name: v.name, p_client_name: v.clientName, p_address: v.address, p_municipality: v.municipality,
    p_value_cents: v.valueCents, p_starts_on: v.startsOn, p_due_on: v.dueOn,
    p_stages: v.stages.map((s) => ({ name: s.name, pct: s.pct, planned_end_on: s.plannedEndOn })),
  });
  if (error) return { ok: false, error: errKey(error) };
  const { data: w } = await supabase.from("site_works").select("id").eq("external_project_id", data as string).single();
  revalidate();
  return { ok: true, workId: w?.id as string };
}

export async function setExternalStageStatus(stageId: string, status: "pending" | "in_progress" | "done"): Promise<ActionResult> {
  if (!uuid.safeParse(stageId).success || !["pending", "in_progress", "done"].includes(status)) return { ok: false, error: "site.err.invalid" };
  const supabase = await createClient();
  const { error, count } = await supabase.from("external_project_stages").update({ status }, { count: "exact" }).eq("id", stageId);
  if (error || !count) return { ok: false, error: error ? errKey(error) : "plan.err.proOnly" };
  revalidate();
  return { ok: true };
}

export async function setWorkActive(workId: string, active: boolean): Promise<ActionResult> {
  if (!uuid.safeParse(workId).success) return { ok: false, error: "site.err.invalid" };
  const supabase = await createClient();
  const { error, count } = await supabase.from("site_works").update({ active }, { count: "exact" }).eq("id", workId);
  if (error || !count) return { ok: false, error: error ? errKey(error) : "site.err.notFound" };
  revalidate();
  return { ok: true };
}
