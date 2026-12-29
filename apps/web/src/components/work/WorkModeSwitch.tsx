import Link from "next/link";
import { getT } from "@/lib/i18n";
import { getMyBusinessProfile, getMyWorkerProfile } from "@/lib/work/data";

// "Estou a usar como…": só para quem tem CV e perfil profissional ao mesmo tempo (ex.: trabalhador que também
// contrata). Cada lado continua a ver só os seus dados: a empresa vê dos trabalhadores apenas o CV (pelas funções
// work_*), e as suas próprias ofertas nunca aparecem a si mesma como trabalhador.
export async function WorkModeSwitch({ current }: { current: "procuro" | "recrutar" }) {
  const [worker, business] = await Promise.all([getMyWorkerProfile(), getMyBusinessProfile()]);
  if (!worker || !business) return null;
  const t = await getT();
  return (
    <nav className="chips" aria-label={t("work.mode.label")} data-testid="work-mode">
      <span className="meta">{t("work.mode.label")}</span>
      <Link className="chip" href="/trabalho/procuro/ofertas" aria-current={current === "procuro" ? "page" : undefined}>{t("work.mode.procuro")}</Link>
      <Link className="chip" href="/trabalho/recrutar/ofertas" aria-current={current === "recrutar" ? "page" : undefined}>{t("work.mode.recrutar")}</Link>
    </nav>
  );
}
