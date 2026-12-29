import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "@/lib/supabase/server";
import { onboardingSchema, workErrKey } from "./schemas";

export type OnboardingResult = { ok: true; userId: string; hasSession: boolean } | { ok: false; error: string };

/**
 * Fim do percurso "Procuro trabalho" (web e app): cria a conta (se ainda não houver sessão), o CV e o papel
 * "procuro trabalho". Sem sessão logo a seguir (confirmação de email ligada), guarda o CV com a service role,
 * só para a conta acabada de criar. Se o CV falhar, a conta nova é apagada.
 */
export async function registerWorker(supabase: SupabaseClient, currentUserId: string | null, input: unknown, locale: string): Promise<OnboardingResult> {
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "work.err.invalid" };
  const { account, suggestion, consent, ...profile } = parsed.data;
  let userId = currentUserId;
  let hasSession = Boolean(currentUserId);

  if (!currentUserId) {
    if (!account) return { ok: false, error: "work.err.invalid" };
    const { data: auth, error } = await supabase.auth.signUp({
      email: account.email,
      password: account.password,
      options: { data: { name: account.name } },
    });
    if (error || !auth.user) {
      const exists = error?.code === "user_already_exists" || /already registered/i.test(error?.message ?? "");
      return { ok: false, error: exists ? "work.err.emailExists" : "work.err.generic" };
    }
    if (auth.user.identities && auth.user.identities.length === 0) return { ok: false, error: "work.err.emailExists" };
    userId = auth.user.id;
    hasSession = Boolean(auth.session);
    profile.display_name = account.name;
  }

  const admin = createServiceClient();
  const client = hasSession ? supabase : admin;
  const { error } = await client.rpc("work_save_profile", { p: { ...profile, consent, user_id: userId } });
  if (error) {
    if (!currentUserId && userId) {
      await supabase.auth.signOut();
      await admin.auth.admin.deleteUser(userId);
    }
    return { ok: false, error: workErrKey(error) };
  }
  await admin.from("profiles")
    .update({ locale, gdpr_consent_at: new Date().toISOString(), ...(account ? { name: account.name } : {}) })
    .eq("id", userId!);
  if (suggestion && hasSession) await supabase.rpc("catalog_suggest", { p_list_key: "trades", p_text: suggestion, p_lang: locale });
  return { ok: true, userId: userId!, hasSession };
}
