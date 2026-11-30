import { redirect } from "next/navigation";
import { getAccess } from "@/lib/access";
import { getT } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";

// Utilizadores e acessos — só Direção. A edição (Fase 6) usa server actions;
// o RLS e os triggers da BD impedem alterações indevidas e registam tudo em audit_log.
export default async function AccessPage() {
  const me = await getAccess();
  if (!me?.access.isSuperadmin) redirect("/admin");
  const t = await getT();

  const supabase = await createClient();
  const { data: users } = await supabase
    .from("profiles")
    .select("id, name, email, is_superadmin, user_area_roles(area, role)")
    .order("name");

  return (
    <div>
      <h1 className="text-2xl font-bold">{t("admin.users")}</h1>
      <table className="mt-6 w-full text-left text-sm">
        <thead>
          <tr className="border-b">
            <th className="py-2">Nome</th>
            <th>Email</th>
            <th>{t("nav.build")}</th>
            <th>{t("nav.services")}</th>
            <th>{t("admin.direction")}</th>
          </tr>
        </thead>
        <tbody>
          {(users ?? []).map((u) => {
            const roles = (u.user_area_roles ?? []) as { area: string; role: string }[];
            return (
              <tr key={u.id} className="border-b">
                <td className="py-2">{u.name}</td>
                <td>{u.email}</td>
                <td>{roles.find((r) => r.area === "build")?.role ?? "—"}</td>
                <td>{roles.find((r) => r.area === "services")?.role ?? "—"}</td>
                <td>{u.is_superadmin ? "✓" : ""}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
