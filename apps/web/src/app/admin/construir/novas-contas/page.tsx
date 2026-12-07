import { listAccountRequests } from "@/lib/admin/data";
import { NewAccounts } from "@/components/admin/NewAccounts";
import { LiveRefresh } from "@/components/services/LiveRefresh";

// Novas contas de Construir (V.*_admin_registos). O layout já verificou o papel; o RLS só devolve os pedidos da área.
export default async function Page() {
  const requests = await listAccountRequests("build");
  return (
    <>
      <LiveRefresh channel="admin-build-accounts" tables={["account_requests"]} />
      <NewAccounts area="build" requests={requests} />
    </>
  );
}
