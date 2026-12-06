import { AdminTabPage } from "@/components/shell/routes";

export default async function Page({ params }: { params: Promise<{ separador: string }> }) {
  const { separador } = await params;
  return <AdminTabPage area="services" tab={separador} />;
}
