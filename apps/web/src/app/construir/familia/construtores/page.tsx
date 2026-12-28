import { getBuildCatalog, getMyFamily, listBuilderProfiles } from "@/lib/build/data";
import { BuildersView } from "./BuildersView";
import { getCatalog } from "@/lib/catalog";

// /construir/familia/construtores — V.casa_familia_explorar (+ mapSVG, perfilHTML, pedidoForm)
export default async function Page({ searchParams }: { searchParams: Promise<{ dist?: string; eco?: string; sol?: string }> }) {
  const [sp, catalog, builders, family, cat] = await Promise.all([searchParams, getBuildCatalog(), listBuilderProfiles(), getMyFamily(), getCatalog()]);
  const districts = cat.districts();
  return (
    <BuildersView
      builders={builders}
      districts={districts}
      solutions={catalog.solutions.map((s) => s.key)}
      canRequest={!!family}
      mediatorFirst={family?.mediator?.name.split(" ")[0] ?? ""}
      initial={{
        dist: sp.dist && districts.includes(sp.dist) ? sp.dist : "all",
        sol: sp.sol && catalog.solutions.some((s) => s.key === sp.sol) ? sp.sol : "all",
        eco: sp.eco === "1",
      }}
    />
  );
}
