import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n";
import { districtsList, getMyBusinessProfile, municipalities } from "@/lib/work/data";
import { getMyPlan, verificationState } from "@/lib/work/business";
import { VerificationState } from "@/components/work/VerificationState";
import { Note } from "@/components/ui/Note";
import { OfferForm } from "./OfferForm";

// /trabalho/recrutar/nova — nova oferta (a BD decide se publica: verificação, plano, salário mínimo, palavras proibidas).
export default async function Page() {
  const [t, profile, plan, districts, concelhos] = await Promise.all([getT(), getMyBusinessProfile(), getMyPlan(), districtsList(), municipalities()]);
  if (!profile) redirect("/trabalho/empresa");
  const state = verificationState(profile);
  const full = plan ? plan.active_offers >= plan.max_offers : false;
  return (
    <>
      <h1>{t("tab.work.business.nova")}</h1>
      {(state !== "verified" && state !== "expiring") && <VerificationState profile={profile} />}
      {full && plan && <Note tone="warning">{plan.is_pro ? t("work.err.planLimit") : t("work.biz.freeLimit", { max: plan.max_offers })}</Note>}
      <OfferForm businessName={profile.legal_name} canSubcontract={Boolean(profile.impic_number)} districts={districts} municipalities={concelhos} />
    </>
  );
}
