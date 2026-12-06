import { redirect } from "next/navigation";
import { canOpenBackoffice } from "@easyhouse/shared";
import { getAccess } from "@/lib/access";
import { landingPath } from "@/lib/landing";

// Verificação NO SERVIDOR: nenhuma página em /admin é mostrada a quem não é admin de uma área ou Direção.
// Cada área (/admin/construir, /admin/servicos) e as páginas da Direção voltam a verificar o seu papel.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await getAccess();
  if (!me) redirect("/login?next=/admin");
  if (!canOpenBackoffice(me.access)) redirect(await landingPath());
  return <>{children}</>;
}
