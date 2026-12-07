import { getServicesRevenue } from "@/lib/admin/data";
import { RevenueView } from "./RevenueView";

// V.serv_admin_receita — só Direção (o layout de /admin/direcao verifica; o RLS de settings também).
export default async function Page() {
  const data = await getServicesRevenue();
  return <RevenueView data={data} />;
}
