"use server";
import { revalidatePath } from "next/cache";
import { AREA_SLUG } from "@easyhouse/shared";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";

/**
 * Pedido de acesso a uma área (cadeado → "Pedir acesso" ou "Quero uma mediadora").
 * O RLS só deixa pedir para si próprio e numa área onde ainda não tem papel; o trigger escreve em audit_log.
 */
export async function requestAreaAccess(area: string, reason: string): Promise<{ ok: boolean }> {
  if ((area !== "build" && area !== "services") || (reason !== "access" && reason !== "mediator")) return { ok: false };
  const me = await getAccess();
  if (!me) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.from("area_access_requests").insert({ user_id: me.userId, area, reason });
  // 23505 = já existe um pedido em aberto: para a pessoa é o mesmo resultado.
  if (error && error.code !== "23505") return { ok: false };
  revalidatePath(`/${AREA_SLUG[area]}`);
  return { ok: true };
}
