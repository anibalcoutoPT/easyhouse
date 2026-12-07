import { useEffect, useState } from "react";
import type { Access, AreaRole } from "@easyhouse/shared";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { authLog } from "./authLog";

/** Sessão atual + papéis do utilizador (lidos através do RLS). */
export function useSessionAccess() {
  const [session, setSession] = useState<Session | null>(null);
  const [access, setAccess] = useState<Access | null>(null);
  const [loading, setLoading] = useState(true);
  // Incrementado por reload() para voltar a ler os papéis (ex.: depois do registo ou de a conta ser aprovada).
  const [version, setVersion] = useState(0);

  useEffect(() => {
    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (error) authLog("getSession:error", error.message);
        setSession(data.session);
      })
      .catch((e) => authLog("getSession:exception", String(e)))
      .finally(() => setLoading(false));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) {
      setAccess(null);
      return;
    }
    const uid = session.user.id;
    let alive = true;
    Promise.all([
      supabase.from("user_area_roles").select("area, role").eq("user_id", uid),
      supabase.from("profiles").select("is_superadmin").eq("id", uid).single(),
    ])
      .then(([roles, profile]) => {
        if (roles.error) authLog("access:rolesError", roles.error.message);
        if (profile.error) authLog("access:profileError", profile.error.message);
        authLog("access:loaded", { roles: (roles.data ?? []).length });
        if (alive) setAccess({ roles: (roles.data ?? []) as AreaRole[], isSuperadmin: Boolean(profile.data?.is_superadmin) });
      })
      // Sem rede: segue sem papéis (o ecrã inicial mostra as áreas fechadas) em vez de ficar à espera.
      .catch((e) => {
        authLog("access:exception", String(e));
        if (alive) setAccess({ roles: [], isSuperadmin: false });
      });
    return () => { alive = false; };
  }, [session, version]);

  return { session, access, loading, reload: () => setVersion((v) => v + 1) };
}
