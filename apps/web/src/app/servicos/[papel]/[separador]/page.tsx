import { RoleTabPage } from "@/components/shell/routes";

export default async function Page({ params }: { params: Promise<{ papel: string; separador: string }> }) {
  const { papel, separador } = await params;
  return <RoleTabPage area="services" roleSlug={papel} tab={separador} />;
}
