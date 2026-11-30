import { redirect } from "next/navigation";
import { getAccess } from "@/lib/access";
import { getT } from "@/lib/i18n";

export default async function AdminDirection() {
  const me = await getAccess();
  if (!me?.access.isSuperadmin) redirect("/admin");
  const t = await getT();
  // Fase 6: receita por área, configuração das taxas (tabela settings), auditoria.
  return <h1 className="text-2xl font-bold">{t("admin.direction")}</h1>;
}
