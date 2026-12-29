import { getBuildCatalog, listBuilders } from "@/lib/build/data";
import { SimulatorView } from "./SimulatorView";
import { getCatalog } from "@/lib/catalog";

// /construir/familia/simulador — V.casa_familia_simulador (simCalc + apoios). Valores de exemplo em
// build_solutions e settings.build_simulator (editáveis pela Direção).
export default async function Page() {
  const [catalog, builders, cat] = await Promise.all([getBuildCatalog(), listBuilders(), getCatalog()]);
  const ecoByDistrict = Object.fromEntries(
    cat.districts().map((d) => [d, builders.filter((b) => b.is_eco && b.district === d).length]),
  );
  return <SimulatorView solutions={catalog.solutions} settings={catalog.simulator} ecoByDistrict={ecoByDistrict} />;
}
