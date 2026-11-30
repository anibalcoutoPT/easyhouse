import "server-only";
import type { Access, AreaRole } from "@easyhouse/shared";
import { createClient } from "./supabase/server";

/** Lê o utilizador autenticado e os seus papéis (através do RLS). */
export async function getAccess(): Promise<{ userId: string; email: string; access: Access } | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: roles }, { data: profile }] = await Promise.all([
    supabase.from("user_area_roles").select("area, role").eq("user_id", user.id),
    supabase.from("profiles").select("is_superadmin").eq("id", user.id).single(),
  ]);

  return {
    userId: user.id,
    email: user.email ?? "",
    access: {
      roles: (roles ?? []) as AreaRole[],
      isSuperadmin: Boolean(profile?.is_superadmin),
    },
  };
}
