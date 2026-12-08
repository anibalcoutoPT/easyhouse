import "server-only";
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "./server";

/**
 * Cliente com a sessão de quem fez o pedido (respeita o RLS), para route handlers usados pela web e pela app:
 *  * app: cabeçalho "Authorization: Bearer <access_token>";
 *  * web: cookies da sessão.
 * Devolve também o utilizador validado pelo Supabase Auth (null se a sessão não é válida).
 */
export async function clientFromRequest(request: Request): Promise<{ supabase: SupabaseClient; userId: string | null }> {
  const auth = request.headers.get("authorization");
  const token = auth?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (token) {
    const supabase = createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data } = await supabase.auth.getUser(token);
    return { supabase, userId: data.user?.id ?? null };
  }
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return { supabase: supabase as unknown as SupabaseClient, userId: data.user?.id ?? null };
}

/** IP do pedido (atrás da Vercel / proxy), para limitar tentativas. */
export function requestIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}
