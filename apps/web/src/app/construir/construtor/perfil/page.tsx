import { availabilityStale } from "@easyhouse/shared";
import { getLocale, getT } from "@/lib/i18n";
import { getMyBuilder } from "@/lib/build/data";
import { BuilderCard } from "@/components/build/bits";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProfileForm } from "./ProfileForm";
import { getCatalog } from "@/lib/catalog";

// /construir/construtor/perfil — V.casa_construtor_perfil
export default async function Page() {
  const [t, locale, builder] = await Promise.all([getT(), getLocale(), getMyBuilder()]);
  const cat = await getCatalog();
  if (!builder) return <EmptyState icon="user" title={t("build.noBuilder")} body={t("build.noBuilderBody")} />;
  return (
    <>
      <h1>{t("tab.build.builder.perfil")}</h1>
      <p className="sub">{t("build.profileForm.sub")}</p>
      {availabilityStale(builder.availability_updated_at) && <p className="bd warn" style={{ display: "inline-block" }}>{t("build.profileForm.stale")}</p>}
      <div className="two">
        <ProfileForm
          nextStart={builder.next_start_date ?? ""}
          ongoing={builder.ongoing_works}
          team={builder.team_size}
          minEur={builder.price_min_m2_cents / 100}
          maxEur={builder.price_max_m2_cents / 100}
        />
        <div className="panel">
          <h2>{t("build.profileForm.howFamiliesSee")}</h2>
          <BuilderCard b={builder} t={t} cat={cat} locale={locale} showLocation={false} />
        </div>
      </div>
    </>
  );
}
