import { getT } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { Table, Td } from "@/components/ui/Table";

// Utilizadores e acessos — só Direção (o layout verifica). A edição (fase do backoffice) usa server actions;
// o RLS e os triggers da BD impedem alterações indevidas e registam tudo em audit_log.
export default async function AccessPage() {
  const t = await getT();
  const supabase = await createClient();
  const { data: users } = await supabase
    .from("profiles")
    .select("id, name, email, is_superadmin, user_area_roles(area, role)")
    .order("name");

  const roleLabel = (area: "build" | "services", roles: { area: string; role: string }[]) => {
    const r = roles.find((x) => x.area === area)?.role;
    return r ? t(`role.${area}.${r}`) : "—";
  };

  return (
    <>
      <h1>{t("admin.users")}</h1>
      <Table
        columns={[
          { label: t("admin.col.name") },
          { label: t("admin.col.email") },
          { label: t("area.build") },
          { label: t("area.services") },
          { label: t("admin.direction") },
        ]}
      >
        {(users ?? []).map((u) => {
          const roles = (u.user_area_roles ?? []) as { area: string; role: string }[];
          return (
            <tr key={u.id}>
              <Td>{u.name}</Td>
              <Td>{u.email}</Td>
              <Td>{roleLabel("build", roles)}</Td>
              <Td>{roleLabel("services", roles)}</Td>
              <Td>{u.is_superadmin ? "✓" : ""}</Td>
            </tr>
          );
        })}
      </Table>
    </>
  );
}
