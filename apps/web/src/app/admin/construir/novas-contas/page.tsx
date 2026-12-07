import { listAccountRequests } from "@/lib/admin/data";
import { NewAccounts } from "@/components/admin/NewAccounts";
import { LiveRefresh } from "@/components/services/LiveRefresh";
import { requireAreaAdmin } from "@/lib/admin/guard";

// Novas contas de Construir (V.*_admin_registos). Papel verificado aqui e no layout; o RLS só devolve os pedidos da área.
export default async function Page() {
  await requireAreaAdmin("build");
  const requests = await listAccountRequests("build");
  return (
    <>
      <LiveRefresh channel="admin-build-accounts" tables={["account_requests"]} />
      <NewAccounts area="build" requests={requests} />
    </>
  );
}
