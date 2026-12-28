"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { parseBuildRevenue, parseServicesRevenue } from "@easyhouse/shared";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { IS_DEMO } from "@/lib/env";
import { canActAsSuperadmin } from "@/lib/admin/guard";

// Ações do backoffice. Quem pode decidir e o que cada decisão faz vivem na BD (decide_account_request,
// verify_professional, resolve_complaint, decide_area_access_request, set_area_role, log_impersonation)
// e no RLS de settings; tudo fica em audit_log. Os erros voltam como chaves de i18n (admin.err.*).

export type ActionResult = { ok: true } | { ok: false; error: string };

const errKey = (e: unknown): string => {
  const msg = e && typeof e === "object" && "message" in e ? String(e.message) : "";
  return msg.startsWith("admin.err.") ? msg : "admin.err.generic";
};
const done = (error: unknown): ActionResult => {
  if (error) return { ok: false, error: errKey(error) };
  revalidatePath("/admin", "layout");
  return { ok: true };
};

const decisionSchema = z.discriminatedUnion("decision", [
  z.object({ decision: z.literal("approve"), requestId: z.string().uuid(), role: z.string().max(20), checks: z.array(z.string().max(60)).max(10) }),
  z.object({ decision: z.literal("info"), requestId: z.string().uuid(), message: z.string().trim().min(1).max(1000) }),
  z.object({ decision: z.literal("reject"), requestId: z.string().uuid(), reason: z.string().min(1).max(60), /* item da lista "Motivos de rejeição de conta" (verificado na BD) */ note: z.string().max(1000) }),
]);

/** Novas contas: Aprovar conta | Pedir informação | Recusar. */
export async function decideAccount(input: z.input<typeof decisionSchema>): Promise<ActionResult> {
  const parsed = decisionSchema.safeParse(input);
  if (!parsed.success) {
    const d = (input as { decision?: string }).decision;
    return { ok: false, error: d === "info" ? "admin.err.message" : "admin.err.invalid" };
  }
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_account_request", {
    p_request_id: v.requestId,
    p_decision: v.decision,
    p_role: v.decision === "approve" ? v.role : undefined,
    p_checks: v.decision === "approve" ? v.checks : [],
    p_message: v.decision === "info" ? v.message : v.decision === "reject" ? v.note : undefined,
    p_reason: v.decision === "reject" ? v.reason : undefined,
  });
  return done(error);
}

/** Verificação de profissionais: Aprovar. */
export async function verifyProfessional(professionalId: string, checks: string[]): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(professionalId).success) return { ok: false, error: "admin.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("verify_professional", { p_professional_id: professionalId, p_checks: checks.slice(0, 10) });
  return done(error);
}

/** Reclamações: Ativar garantia | Reembolsar. */
export async function resolveComplaint(complaintId: string, resolution: "guarantee" | "refund"): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(complaintId).success || !["guarantee", "refund"].includes(resolution)) {
    return { ok: false, error: "admin.err.invalid" };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("resolve_complaint", { p_complaint_id: complaintId, p_resolution: resolution });
  return done(error);
}

/** Pedidos de acesso: Aprovar (com o papel) | Recusar. */
export async function decideAccessRequest(requestId: string, decision: "approve" | "reject", role?: string): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(requestId).success) return { ok: false, error: "admin.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_area_access_request", { p_request_id: requestId, p_decision: decision, p_role: role });
  return done(error);
}

/** Tabela de acessos: papel de uma pessoa numa área ("" = Sem acesso). */
export async function setAreaRole(userId: string, area: "build" | "services", role: string): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(userId).success || !["build", "services"].includes(area)) return { ok: false, error: "admin.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_area_role", { p_user_id: userId, p_area: area, p_role: role });
  return done(error);
}

/** Receita Serviços: gravar as hipóteses (o RLS de settings só deixa a Direção; fica em audit_log). */
export async function saveServicesRevenue(input: Record<string, unknown>): Promise<ActionResult> {
  const value = parseServicesRevenue(input);
  if (!value) return { ok: false, error: "admin.err.hypotheses" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("settings").update({ value }).eq("key", "services_revenue").select("key");
  if (!error && !data?.length) return { ok: false, error: "admin.err.forbidden" };
  return done(error);
}

/** Receita Construir: gravar as hipóteses do cenário anual (só Direção: verificado aqui e no RLS de settings). */
export async function saveBuildRevenue(input: Record<string, unknown>): Promise<ActionResult> {
  if (!(await canActAsSuperadmin())) return { ok: false, error: "admin.err.forbidden" };
  const value = parseBuildRevenue(input);
  if (!value) return { ok: false, error: "admin.err.hypotheses" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("settings").update({ value: { ...value } }).eq("key", "build_revenue").select("key");
  if (!error && !data?.length) return { ok: false, error: "admin.err.forbidden" };
  return done(error);
}

/**
 * "Entrar como" (só local/staging). A BD confirma que quem pede é da Direção e regista em audit_log;
 * depois o servidor cria a sessão da outra pessoa com a service role (nunca chega ao browser).
 */
export async function impersonate(userId: string): Promise<ActionResult> {
  if (!IS_DEMO) return { ok: false, error: "admin.err.forbidden" };
  if (!z.string().uuid().safeParse(userId).success) return { ok: false, error: "admin.err.invalid" };
  const supabase = await createClient();
  const { data: email, error } = await supabase.rpc("log_impersonation", { p_target_id: userId });
  if (error || !email) return { ok: false, error: errKey(error) };

  const { data: link, error: linkError } = await createServiceClient().auth.admin.generateLink({ type: "magiclink", email });
  if (linkError || !link.properties?.hashed_token) return { ok: false, error: "admin.err.generic" };
  await supabase.auth.signOut();
  const { error: otpError } = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: link.properties.hashed_token });
  if (otpError) redirect("/login");
  revalidatePath("/", "layout");
  redirect("/");
}

/** Direção: preço mensal do Plano Pro (settings.plans.proMonthlyCents; o trigger settings_audit regista a mudança). */
export async function saveProPrice(cents: number): Promise<ActionResult> {
  if (!(await canActAsSuperadmin())) return { ok: false, error: "admin.err.forbidden" };
  if (!Number.isInteger(cents) || cents < 100 || cents > 100_000) return { ok: false, error: "site.err.value" };
  const supabase = await createClient();
  const { data: row } = await supabase.from("settings").select("value").eq("key", "plans").single();
  const value = { ...((row?.value as Record<string, unknown> | null) ?? {}), proMonthlyCents: cents };
  const { data, error } = await supabase.from("settings").update({ value }).eq("key", "plans").select("key");
  if (!error && !data?.length) return { ok: false, error: "admin.err.forbidden" };
  revalidatePath("/admin/direcao/receita-construir");
  return done(error);
}
