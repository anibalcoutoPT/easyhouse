import { redirect } from "next/navigation";
import { isAreaAdmin } from "@easyhouse/shared";
import { getAccess } from "@/lib/access";
import { getT } from "@/lib/i18n";

export default async function AdminServices() {
  const me = await getAccess();
  if (!me || !isAreaAdmin(me.access, "services")) redirect("/admin");
  const t = await getT();
  // Fase 2: profissionais por aprovar, marcações, disputas, comissões, planos Pro e Casa Tranquila.
  return <h1 className="text-2xl font-bold">{t("admin.services")}</h1>;
}
