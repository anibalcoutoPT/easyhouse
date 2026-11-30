import { getT } from "@/lib/i18n";

// Pesquisa de profissionais é pública (Fase 1). Marcar e pagar exige login com papel em Serviços.
export default async function ServicesHome() {
  const t = await getT();
  return (
    <section>
      <h1 className="mt-8 text-3xl font-extrabold text-services">{t("home.services.title")}</h1>
      <p className="mt-2">{t("home.services.body")}</p>
    </section>
  );
}
