import { AreaGate } from "@/components/AreaGate";
import { getT } from "@/lib/i18n";

export default async function BuildHome() {
  const t = await getT();
  return (
    <AreaGate area="build">
      <h1 className="mt-8 text-3xl font-extrabold text-build">{t("home.build.title")}</h1>
      {/* Fases 3 a 6: construtores, simulador, orçamentos, percurso da família, Casa Garantida. */}
    </AreaGate>
  );
}
