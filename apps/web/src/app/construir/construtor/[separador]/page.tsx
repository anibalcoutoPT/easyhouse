import { RoleTabPage } from "@/components/shell/routes";

// Separadores de etapas seguintes (ex.: A minha obra, Mediadora, Assistente IA): ecrã "em construção".
export default async function Page({ params }: { params: Promise<{ separador: string }> }) {
  const { separador } = await params;
  return <RoleTabPage area="build" roleSlug="construtor" tab={separador} />;
}
