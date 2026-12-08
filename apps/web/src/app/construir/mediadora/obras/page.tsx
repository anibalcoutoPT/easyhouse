import { PartyWorksPage } from "@/components/site/PartyWorksPage";

// /construir/mediadora/obras — trabalhos a mais e diário partilhado das obras das suas famílias (ecrã 11),
// com alerta quando um trabalho a mais está sem resposta há mais de 3 dias.
export default function Page({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  return <PartyWorksPage searchParams={searchParams} base="/construir/mediadora/obras" />;
}
