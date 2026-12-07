import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import type { Access, AreaRole, AccountRequestStatus, AccountType, Area } from "@easyhouse/shared";
import { createClient } from "./supabase/server";

export const AREA_COOKIE = "easyhouse-area";

export interface Me {
  userId: string;
  email: string;
  name: string;
  access: Access;
}

/** Lê o utilizador autenticado e os seus papéis (através do RLS). Uma vez por pedido. */
export const getAccess = cache(async (): Promise<Me | null> => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: roles }, { data: profile }] = await Promise.all([
    supabase.from("user_area_roles").select("area, role").eq("user_id", user.id),
    supabase.from("profiles").select("name, is_superadmin").eq("id", user.id).single(),
  ]);

  return {
    userId: user.id,
    email: user.email ?? "",
    name: profile?.name || user.email || "",
    access: {
      roles: (roles ?? []) as AreaRole[],
      isSuperadmin: Boolean(profile?.is_superadmin),
    },
  };
});

export interface AccountRequest {
  id: string;
  requested_type: AccountType;
  area: Area;
  status: AccountRequestStatus;
  admin_message: string | null;
  reject_reason: string | null;
  reject_reason_key: string | null;
  created_at: string;
}

/** O pedido de conta do próprio utilizador (o RLS só devolve o seu). */
export const getMyAccountRequest = cache(async (): Promise<AccountRequest | null> => {
  const me = await getAccess();
  if (!me) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("account_requests")
    .select("id, requested_type, area, status, admin_message, reject_reason, reject_reason_key, created_at")
    .eq("user_id", me.userId)
    .maybeSingle();
  return (data as AccountRequest | null) ?? null;
});

/** Conta ainda por validar: sem papel em nenhuma área e com pedido que não está aprovado. */
export async function isAwaitingValidation(me: Me): Promise<boolean> {
  if (me.access.roles.length > 0 || me.access.isSuperadmin) return false;
  const req = await getMyAccountRequest();
  return Boolean(req && req.status !== "approved");
}

/** Última área usada (cookie escrito pelo middleware). */
export async function getLastArea(): Promise<Area | null> {
  const v = (await cookies()).get(AREA_COOKIE)?.value;
  return v === "build" || v === "services" ? v : null;
}
