import { redirect } from "next/navigation";
import { getAccess } from "@/lib/access";
import { getLocale, getT } from "@/lib/i18n";
import { districtsList, getMyWorkerProfile, municipalities } from "@/lib/work/data";
import { WorkPublicFrame } from "../WorkPublicFrame";
import { Onboarding } from "./Onboarding";

// /trabalho/comecar — percurso "Procuro trabalho" (público). Quem já tem CV vai para as ofertas.
export default async function Page() {
  const me = await getAccess();
  if (me && (await getMyWorkerProfile())) redirect("/trabalho/procuro/ofertas");
  const [t, locale, districts, concelhos] = await Promise.all([getT(), getLocale(), districtsList(), municipalities()]);
  return (
    <WorkPublicFrame title={t("work.onb.title")} locale={locale}>
      <Onboarding account={me ? { name: me.name, email: me.email } : null} districts={districts} municipalities={concelhos} />
    </WorkPublicFrame>
  );
}
