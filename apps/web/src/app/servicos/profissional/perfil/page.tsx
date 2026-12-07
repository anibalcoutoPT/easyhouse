import { getLocale, getT } from "@/lib/i18n";
import { getMyProfessional } from "@/lib/services/data";
import { ProCard } from "@/components/services/ProCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProfileForm } from "./ProfileForm";

// /servicos/profissional/perfil — V.serv_profissional_perfilp
export default async function Page() {
  const [t, locale, pro] = await Promise.all([getT(), getLocale(), getMyProfessional()]);
  if (!pro) return <EmptyState icon="user" title={t("services.noProfile")} body={t("services.noProfileBody")} />;
  return (
    <>
      <h1>{t("tab.services.professional.perfil")}</h1>
      <p className="sub">{t("services.profileIntro")}</p>
      <div className="two">
        <ProfileForm hourly={pro.hourly_rate_cents} callout={pro.callout_cents} urgent={pro.accepts_emergencies} factor={pro.price_factor} />
        <div className="panel">
          <h2>{t("services.howClientsSee")}</h2>
          <ProCard pro={pro} t={t} locale={locale} />
        </div>
      </div>
    </>
  );
}
