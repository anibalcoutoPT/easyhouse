import { redirect } from "next/navigation";
import { roleIn } from "@easyhouse/shared";
import { AreaLayout } from "@/components/shell/routes";
import { WorkModeSwitch } from "@/components/work/WorkModeSwitch";
import { getAccess } from "@/lib/access";
import { getMyBusinessProfile, getMyWorkerProfile } from "@/lib/work/data";

// /trabalho/procuro/* — quem procura trabalho e quem trabalha por conta própria (verificado no servidor).
// Conta o papel OU o CV: quem tem CV e também registou uma empresa (papel "business", um por área) continua a
// usar este lado. O RLS e as funções work_* impõem o mesmo pelo perfil.
export default async function Layout({ children }: { children: React.ReactNode }) {
  const me = await getAccess();
  if (!me) redirect("/login?next=/trabalho/procuro");
  const role = roleIn(me.access, "work");
  const [worker, business] = await Promise.all([getMyWorkerProfile(), getMyBusinessProfile()]);
  if (!worker && role !== "worker" && role !== "self_employed") redirect("/trabalho");
  const tabsRole = role === "self_employed" || business?.kind === "self_employed" ? "self_employed" : "worker";
  return (
    <AreaLayout area="work" tabsRole={tabsRole}>
      <WorkModeSwitch current="procuro" />
      {children}
    </AreaLayout>
  );
}
