import "server-only";
import { redirect } from "next/navigation";
import { isAreaAdmin, type Area } from "@easyhouse/shared";
import { getAccess, type Me } from "@/lib/access";

// Verificação de papel NO SERVIDOR em cada página e em cada ação do backoffice (além dos layouts e do RLS):
// um layout não volta a correr numa server action, por isso cada ação confirma o papel por si.

/** Páginas de /admin/<área>: só admin dessa área ou Direção. */
export async function requireAreaAdmin(area: Area): Promise<Me> {
  const me = await getAccess();
  if (!me) redirect("/login?next=/admin");
  if (!isAreaAdmin(me.access, area)) redirect("/admin");
  return me;
}

/** Páginas só da Direção (SUPER_ONLY). */
export async function requireSuperadmin(): Promise<Me> {
  const me = await getAccess();
  if (!me) redirect("/login?next=/admin");
  if (!me.access.isSuperadmin) redirect("/admin");
  return me;
}

/** Server actions: true quando quem chama é admin da área (ou Direção). */
export async function canActAsAreaAdmin(area: Area): Promise<boolean> {
  const me = await getAccess();
  return Boolean(me && isAreaAdmin(me.access, area));
}

/** Server actions só da Direção. */
export async function canActAsSuperadmin(): Promise<boolean> {
  const me = await getAccess();
  return Boolean(me?.access.isSuperadmin);
}
