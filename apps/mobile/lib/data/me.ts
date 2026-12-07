import { supabase } from "@/lib/supabase";

// Utilizador autenticado lido da sessão guardada (sem pedido à rede, ao contrário de auth.getUser()).
// O RLS no servidor volta a verificar o token em cada pedido.

export async function currentUser(): Promise<{ id: string } | null> {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  return id ? { id } : null;
}

/** Equivalente a getAccess() da web para as leituras: só o id do utilizador. */
export async function getMe(): Promise<{ userId: string } | null> {
  const u = await currentUser();
  return u ? { userId: u.id } : null;
}
