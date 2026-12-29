"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { canActAsAreaAdmin } from "@/lib/admin/guard";
import { getAccess } from "@/lib/access";
import { workErrKey } from "@/lib/work/schemas";

// Ações do backoffice do Trabalho: confirmam NO SERVIDOR que quem chama é admin de Construir ou Direção e chamam
// as funções da BD (work_verify_business, work_review_offer, work_handle_report, work_set_setting), que voltam a
// verificar o papel e escrevem em audit_log.

export type ActionResult = { ok: true } | { ok: false; error: string };
const uuid = z.string().uuid();

async function call(fn: string, args: Record<string, unknown>): Promise<ActionResult> {
  if (!(await canActAsAreaAdmin("build"))) return { ok: false, error: "work.err.forbidden" };
  const supabase = await createClient();
  const { error } = await supabase.rpc(fn as never, args as never);
  if (error) return { ok: false, error: workErrKey(error) };
  revalidatePath("/admin/construir/trabalho");
  return { ok: true };
}

const checklist = z.object({ nif: z.boolean(), impic: z.boolean(), insurance: z.boolean() });

export async function verifyBusiness(id: string, action: "verify" | "reject" | "suspend", note: string, list: unknown): Promise<ActionResult> {
  const c = checklist.safeParse(list);
  if (!uuid.safeParse(id).success || !["verify", "reject", "suspend"].includes(action) || !c.success) return { ok: false, error: "work.err.invalid" };
  return call("work_verify_business", { p_business_id: id, p_action: action, p_note: note.slice(0, 1000), p_checklist: c.data });
}

export async function reviewOffer(id: string, publish: boolean, reason: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "work.err.invalid" };
  return call("work_review_offer", { p_offer_id: id, p_publish: publish, p_reason: reason.slice(0, 500) });
}

export async function handleReport(id: string, upheld: boolean): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "work.err.invalid" };
  return call("work_handle_report", { p_report_id: id, p_upheld: upheld });
}

export async function setWorkSetting(key: "min_wage_monthly_cents" | "verification_months", value: number, reason: string): Promise<ActionResult> {
  if (!["min_wage_monthly_cents", "verification_months"].includes(key) || !Number.isInteger(value)) return { ok: false, error: "work.err.invalid" };
  return call("work_set_setting", { p_key: key, p_value: value, p_reason: reason.slice(0, 300) });
}

/** Apaga do Storage os ficheiros dos CVs apagados por inatividade (a BD não apaga ficheiros). Service role só aqui. */
export async function cleanupFiles(): Promise<ActionResult> {
  if (!(await canActAsAreaAdmin("build"))) return { ok: false, error: "work.err.forbidden" };
  const me = await getAccess();
  const supabase = await createClient();
  const { data } = await supabase.from("work_file_cleanup").select("id, bucket, path").limit(500);
  const rows = data ?? [];
  const admin = createServiceClient();
  for (const bucket of ["trabalho-fotos", "trabalho-docs"]) {
    const paths = rows.filter((r) => r.bucket === bucket).map((r) => r.path);
    if (paths.length) await admin.storage.from(bucket).remove(paths);
  }
  if (rows.length) {
    await supabase.from("work_file_cleanup").delete().in("id", rows.map((r) => r.id));
    await admin.from("audit_log").insert({ actor_id: me?.userId ?? null, action: "work:file_cleanup", entity: "storage", after: { files: rows.length } });
  }
  revalidatePath("/admin/construir/trabalho");
  return { ok: true };
}
