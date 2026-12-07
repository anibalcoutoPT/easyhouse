import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Access } from "@easyhouse/shared";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { useSessionAccess } from "./access";

// Sessão partilhada pelos ecrãs autenticados: utilizador, papéis (RLS) e nome do perfil.
// Lida uma vez no layout raiz; os ecrãs usam useMe().

export interface Me {
  session: Session | null;
  userId: string | null;
  name: string;
  email: string;
  access: Access | null;
  loading: boolean;
  /** Volta a ler os papéis (depois do registo, de a conta ser aprovada, etc.). */
  reload: () => void;
}

const SessionContext = createContext<Me>({
  session: null, userId: null, name: "", email: "", access: null, loading: true, reload: () => {},
});

export function SessionProvider({ children }: { children: ReactNode }) {
  const { session, access, loading, reload } = useSessionAccess();
  const userId = session?.user.id ?? null;
  const [name, setName] = useState("");

  useEffect(() => {
    if (!userId) {
      setName("");
      return;
    }
    supabase.from("profiles").select("name").eq("id", userId).maybeSingle()
      .then(({ data }) => setName(data?.name ?? ""), () => {});
  }, [userId, access]);

  return (
    <SessionContext.Provider value={{ session, userId, name, email: session?.user.email ?? "", access, loading, reload }}>
      {children}
    </SessionContext.Provider>
  );
}

export const useMe = () => useContext(SessionContext);
