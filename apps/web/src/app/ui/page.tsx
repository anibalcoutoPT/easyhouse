import { notFound } from "next/navigation";
import { IS_DEMO } from "@/lib/env";
import { getT } from "@/lib/i18n";
import { HOUSE_STAGES } from "@/components/drawings/HouseSvg";
import { Gallery } from "./Gallery";

// /ui — página interna (só local/staging) com os componentes, para comparar com o protótipo
// lado a lado, nas duas áreas e nos modos claro/escuro. Os textos reutilizam chaves existentes.
export default async function UiPage() {
  if (!IS_DEMO) notFound();
  const t = await getT();
  return (
    <div className="main" style={{ margin: "0 auto" }}>
      <h1>{t("ui.title")}</h1>
      <p className="sub">{t("ui.body")}</p>
      <Gallery area="build" houseLabel={t("house.aria", { done: 3 })} doneLabel={t("house.aria", { done: HOUSE_STAGES })} />
      <Gallery area="services" houseLabel={t("house.aria", { done: 3 })} doneLabel={t("house.aria", { done: HOUSE_STAGES })} />
    </div>
  );
}
