"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { BUILDER_VERIFY_CHECKLIST, ECO_DECISIONS, REPORT_DECISIONS } from "@easyhouse/shared";
import { createClient } from "@/lib/supabase/server";
import { canActAsAreaAdmin } from "@/lib/admin/guard";

// Ações do backoffice de Construir. Cada uma: valida os dados, confirma NO SERVIDOR que quem chama é admin de
// Construir ou Direção, e chama a função da BD (verify_builder, reject_builder, decide_eco_offer,
// resolve_support_case, decide_review_report), que volta a verificar o papel e as regras.
// Tudo fica em audit_log (gatilhos na BD). Os erros voltam como chaves de i18n (admin.err.*).

export type ActionResult = { ok: true } | { ok: false; error: string };

const uuid = z.string().uuid();

const finish = (error: unknown): ActionResult => {
  if (error) {
    const msg = typeof error === "object" && error && "message" in error ? String(error.message) : "";
    return { ok: false, error: msg.startsWith("admin.err.") ? msg : "admin.err.generic" };
  }
  revalidatePath("/admin", "layout");
  revalidatePath("/construir", "layout");
  return { ok: true };
};

async function guard(...ids: string[]): Promise<ActionResult | null> {
  if (ids.some((id) => !uuid.safeParse(id).success)) return { ok: false, error: "admin.err.invalid" };
  if (!(await canActAsAreaAdmin("build"))) return { ok: false, error: "admin.err.forbidden" };
  return null;
}

const checksSchema = z.array(z.enum(BUILDER_VERIFY_CHECKLIST)).max(BUILDER_VERIFY_CHECKLIST.length);

/** Verificação: Aprovar e publicar (exige os quatro pontos). */
export async function verifyBuilder(builderId: string, checks: string[]): Promise<ActionResult> {
  const denied = await guard(builderId);
  if (denied) return denied;
  const parsed = checksSchema.safeParse(checks);
  if (!parsed.success) return { ok: false, error: "admin.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("verify_builder", { p_builder_id: builderId, p_checks: parsed.data });
  return finish(error);
}

/** Verificação: Rejeitar (o construtor é avisado por email). */
export async function rejectBuilder(builderId: string): Promise<ActionResult> {
  const denied = await guard(builderId);
  if (denied) return denied;
  const supabase = await createClient();
  const { error } = await supabase.rpc("reject_builder", { p_builder_id: builderId });
  return finish(error);
}

/** Validação ECO: Atribuir ECO | Atribuir ECO+ | Rejeitar. */
export async function decideEcoOffer(offerId: string, decision: string): Promise<ActionResult> {
  const denied = await guard(offerId);
  if (denied) return denied;
  const parsed = z.enum(ECO_DECISIONS).safeParse(decision);
  if (!parsed.success) return { ok: false, error: "admin.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_eco_offer", { p_offer_id: offerId, p_decision: parsed.data });
  return finish(error);
}

/** Casos de apoio: Marcar resolvido. */
export async function resolveSupportCase(caseId: string): Promise<ActionResult> {
  const denied = await guard(caseId);
  if (denied) return denied;
  const supabase = await createClient();
  const { error } = await supabase.rpc("resolve_support_case", { p_case_id: caseId });
  return finish(error);
}

/** Moderação: Manter | Remover avaliação. */
export async function decideReviewReport(reportId: string, decision: string): Promise<ActionResult> {
  const denied = await guard(reportId);
  if (denied) return denied;
  const parsed = z.enum(REPORT_DECISIONS).safeParse(decision);
  if (!parsed.success) return { ok: false, error: "admin.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_review_report", { p_report_id: reportId, p_decision: parsed.data });
  return finish(error);
}
