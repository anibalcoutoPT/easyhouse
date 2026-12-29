import { redirect } from "next/navigation";
import { getLocale, getT } from "@/lib/i18n";
import { districtsList, getMyBusinessProfile, municipalities, verificationMonths } from "@/lib/work/data";
import { BusinessForm } from "@/components/work/BusinessForm";
import { WorkPublicFrame } from "../WorkPublicFrame";

// /trabalho/empresa — "Quero contratar": registar o perfil profissional (com conta; o middleware pede o login).
export default async function Page() {
  if (await getMyBusinessProfile()) redirect("/trabalho/recrutar/perfil");
  const [t, locale, districts, concelhos, months] = await Promise.all([getT(), getLocale(), districtsList(), municipalities(), verificationMonths()]);
  return (
    <WorkPublicFrame title={t("work.biz.registerTitle")} locale={locale}>
      <p className="meta">{t("work.biz.registerSub")}</p>
      <BusinessForm verificationMonths={months} profile={null} districts={districts} municipalities={concelhos} next="/trabalho/recrutar/perfil" />
    </WorkPublicFrame>
  );
}
