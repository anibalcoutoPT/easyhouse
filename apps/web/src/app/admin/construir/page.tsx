import { redirect } from "next/navigation";
import { isAreaAdmin } from "@easyhouse/shared";
import { getAccess } from "@/lib/access";
import { getT } from "@/lib/i18n";

export default async function AdminBuild() {
  const me = await getAccess();
  if (!me || !isAreaAdmin(me.access, "build")) redirect("/admin");
  const t = await getT();
  // Fase 6: validação de construtores e documentos, ofertas ECO, obras, vistorias, SOS Obra.
  return <h1 className="text-2xl font-bold">{t("admin.build")}</h1>;
}
