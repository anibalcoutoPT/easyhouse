import { redirect } from "next/navigation";
import { isAreaAdmin, preferredArea } from "@easyhouse/shared";
import { getAccess, getLastArea } from "@/lib/access";

// /admin → Novas contas da área que a pessoa administra (a última usada, se administrar as duas).
export default async function AdminHome() {
  const me = await getAccess();
  if (!me) redirect("/login?next=/admin");
  const adminOnly = { ...me.access, roles: me.access.roles.filter((r) => r.role === "admin") };
  const area = preferredArea(adminOnly, await getLastArea());
  if (area && isAreaAdmin(me.access, area)) redirect(`/admin/${area === "build" ? "construir" : "servicos"}/novas-contas`);
  redirect("/admin/acessos");
}
