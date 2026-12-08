import { redirect } from "next/navigation";
import { getMyWorks } from "@/lib/site/data";

// /construir/construtor/hoje?obra= — destino dos avisos ("Nova foto", "Falta material"): abre Hoje na obra.
export default async function Page({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  const [{ obra }, works] = await Promise.all([searchParams, getMyWorks()]);
  const w = works.find((x) => x.work_id === obra) ?? works.find((x) => x.active);
  redirect(w ? `/construir/construtor/gestao/${w.work_id}?v=hoje` : "/construir/construtor/gestao");
}
