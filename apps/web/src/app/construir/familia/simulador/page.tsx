import { getBuildCatalog, listBuilders } from "@/lib/build/data";
import { SimulatorView } from "./SimulatorView";

// /construir/familia/simulador — V.casa_familia_simulador (simCalc + apoios). Valores de exemplo em
// build_solutions e settings.build_simulator (editáveis pela Direção).
export default async function Page() {
  const [catalog, builders] = await Promise.all([getBuildCatalog(), listBuilders()]);
  const ecoByDistrict = Object.fromEntries(
    catalog.districts.map((d) => [d, builders.filter((b) => b.is_eco && b.district === d).length]),
  );
  return <SimulatorView solutions={catalog.solutions} settings={catalog.simulator} ecoByDistrict={ecoByDistrict} />;
}
