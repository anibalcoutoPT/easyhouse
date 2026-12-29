import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n";
import { districtsList, getMyBusinessProfile, municipalities, verificationMonths } from "@/lib/work/data";
import { getMyPlan } from "@/lib/work/business";
import { BusinessForm } from "@/components/work/BusinessForm";
import { VerificationState } from "@/components/work/VerificationState";

// /trabalho/recrutar/perfil — perfil profissional, estado da verificação e plano.
export default async function Page() {
  const [t, profile, plan, districts, concelhos, months] = await Promise.all([getT(), getMyBusinessProfile(), getMyPlan(), districtsList(), municipalities(), verificationMonths()]);
  if (!profile) redirect("/trabalho/empresa");
  return (
    <>
      <h1>{t("tab.work.business.perfil")}</h1>
      <VerificationState profile={profile} />
      {plan && <p className="meta" data-testid="work-plan">{plan.is_pro ? t("work.biz.planPro", { max: plan.max_offers }) : t("work.biz.planFree", { max: plan.max_offers })}</p>}
      <BusinessForm verificationMonths={months} profile={profile} districts={districts} municipalities={concelhos} />
    </>
  );
}
