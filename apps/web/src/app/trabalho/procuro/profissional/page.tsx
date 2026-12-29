import { getT } from "@/lib/i18n";
import { districtsList, getMyBusinessProfile, municipalities, verificationMonths } from "@/lib/work/data";
import { BusinessForm } from "@/components/work/BusinessForm";
import { VerificationState } from "@/components/work/VerificationState";
import { Button } from "@/components/ui/Button";

// /trabalho/procuro/profissional — quem procura trabalho e também trabalha por conta própria: com o perfil
// verificado (e IMPIC) vê também subempreitadas e pode publicar ofertas em "Recrutar".
export default async function Page() {
  const [t, profile, districts, concelhos, months] = await Promise.all([getT(), getMyBusinessProfile(), districtsList(), municipalities(), verificationMonths()]);
  return (
    <>
      <h1>{t("tab.work.worker.profissional")}</h1>
      <p className="sub">{t("work.biz.selfSub")}</p>
      {profile && <VerificationState profile={profile} />}
      {profile && <p><Button variant="ghost" href="/trabalho/recrutar/ofertas">{t("work.biz.goRecruit")}</Button></p>}
      <BusinessForm verificationMonths={months} profile={profile} fixedKind={profile?.kind ?? "self_employed"} districts={districts} municipalities={concelhos} />
    </>
  );
}
