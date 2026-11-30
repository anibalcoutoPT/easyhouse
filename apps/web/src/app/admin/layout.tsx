import Link from "next/link";
import { redirect } from "next/navigation";
import { canOpenBackoffice, isAreaAdmin } from "@easyhouse/shared";
import { getAccess } from "@/lib/access";
import { getT } from "@/lib/i18n";

// Verificação NO SERVIDOR: nenhuma página em /admin é mostrada a quem não é admin.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await getAccess();
  if (!me) redirect("/login?next=/admin");
  const t = await getT();

  if (!canOpenBackoffice(me.access)) {
    return <p className="mt-12 rounded-2xl bg-white p-6">{t("admin.denied")}</p>;
  }

  return (
    <div className="mt-6 grid gap-6 md:grid-cols-[220px_1fr]">
      <aside className="grid content-start gap-2 rounded-3xl bg-white p-4 text-sm font-semibold">
        <h2 className="mb-2 text-lg">{t("admin.title")}</h2>
        {isAreaAdmin(me.access, "services") && <Link href="/admin/servicos">{t("admin.services")}</Link>}
        {isAreaAdmin(me.access, "build") && <Link href="/admin/construir">{t("admin.build")}</Link>}
        {me.access.isSuperadmin && <Link href="/admin/acessos">{t("admin.users")}</Link>}
        {me.access.isSuperadmin && <Link href="/admin/direcao">{t("admin.direction")}</Link>}
      </aside>
      <section className="rounded-3xl bg-white p-6">{children}</section>
    </div>
  );
}
