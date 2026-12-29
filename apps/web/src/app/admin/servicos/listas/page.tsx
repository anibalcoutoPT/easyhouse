import { ListsScreen } from "@/components/admin/lists/ListsScreen";

// /admin/servicos/listas — backoffice "Listas" (mockup 12). Papel verificado no servidor dentro do ecrã.
export default async function Page({ searchParams }: { searchParams: Promise<{ l?: string; q?: string }> }) {
  return <ListsScreen area="services" sp={await searchParams} />;
}
