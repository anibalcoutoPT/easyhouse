import { PartyWorksPage } from "@/components/site/PartyWorksPage";

// /construir/fiscal/obras — trabalhos a mais e diário partilhado das obras que fiscaliza (ecrã 11).
export default function Page({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  return <PartyWorksPage searchParams={searchParams} base="/construir/fiscal/obras" />;
}
