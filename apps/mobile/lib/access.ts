import { useEffect, useState } from "react";
import type { Access, AreaRole } from "@easyhouse/shared";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";

/** Sessão atual + papéis do utilizador (lidos através do RLS). */
export function useSessionAccess() {
  const [session, setSession] = useState<Session | null>(null);
  const [access, setAccess] = useState<Access | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) {
      setAccess(null);
      return;
    }
    const uid = session.user.id;
    Promise.all([
      supabase.from("user_area_roles").select("area, role").eq("user_id", uid),
      supabase.from("profiles").select("is_superadmin").eq("id", uid).single(),
    ]).then(([roles, profile]) =>
      setAccess({
        roles: (roles.data ?? []) as AreaRole[],
        isSuperadmin: Boolean(profile.data?.is_superadmin),
      }),
    );
  }, [session]);

  return { session, access, loading };
}
