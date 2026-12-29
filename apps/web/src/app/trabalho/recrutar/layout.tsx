import { redirect } from "next/navigation";
import { AreaLayout } from "@/components/shell/routes";
import { getAccess } from "@/lib/access";
import { getMyBusinessProfile } from "@/lib/work/data";
import { WorkModeSwitch } from "@/components/work/WorkModeSwitch";

// /trabalho/recrutar/* — quem tem perfil profissional (empresa ou por conta própria). Verificado no servidor;
// o RLS e as funções work_* voltam a impor o mesmo (só o dono vê as suas ofertas e respostas).
export default async function Layout({ children }: { children: React.ReactNode }) {
  const me = await getAccess();
  if (!me) redirect("/login?next=/trabalho/recrutar");
  if (!(await getMyBusinessProfile())) redirect("/trabalho/empresa");
  return (
    <AreaLayout area="work" tabsRole="business">
      <WorkModeSwitch current="recrutar" />
      {children}
    </AreaLayout>
  );
}
