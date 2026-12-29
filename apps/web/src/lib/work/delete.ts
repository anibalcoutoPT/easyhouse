import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "@/lib/supabase/server";

/**
 * "Apagar tudo" de quem procura trabalho (web e app): apaga o CV, as fotos e o certificado com a sessão da pessoa
 * (work_delete_my_data, que escreve em audit_log). Se a pessoa não tiver mais nenhum papel nem perfil de empresa,
 * apaga também a conta com a service role (só no servidor), com registo em audit_log.
 */
export async function deleteWorkerData(supabase: SupabaseClient, userId: string, isSuperadmin: boolean): Promise<{ ok: true; accountDeleted: boolean } | { ok: false; error: { message?: string; code?: string } }> {
  const { data: paths, error } = await supabase.rpc("work_delete_my_data");
  if (error) return { ok: false, error };
  const files = (paths ?? []) as string[];
  const photos = files.filter((p) => !p.includes("/safety-"));
  const docs = files.filter((p) => p.includes("/safety-"));
  if (photos.length) await supabase.storage.from("trabalho-fotos").remove(photos);
  if (docs.length) await supabase.storage.from("trabalho-docs").remove(docs);

  const { data: roles } = await supabase.from("user_area_roles").select("area").eq("user_id", userId);
  const { data: biz } = await supabase.from("business_profiles").select("id").eq("user_id", userId).maybeSingle();
  if (isSuperadmin || (roles ?? []).length > 0 || biz) return { ok: true, accountDeleted: false };
  const admin = createServiceClient();
  await admin.from("audit_log").insert({ actor_id: userId, action: "work:delete_account", entity: "profiles", entity_id: userId });
  const { error: delErr } = await admin.auth.admin.deleteUser(userId);
  return { ok: true, accountDeleted: !delErr };
}
