import Link from "next/link";
import { getT } from "@/lib/i18n";
import { getMyPlan } from "@/lib/site/data";
import { ProNotice } from "@/components/site/bits";
import { ExternalProjectForm } from "../ui";

// /construir/construtor/gestao/nova — Nova obra fora da EasyHouse (Plano Pro). A BD recusa sem Pro.
export default async function Page() {
  const [t, plan] = await Promise.all([getT(), getMyPlan()]);
  return (
    <>
      <p className="meta"><Link href="/construir/construtor/gestao">{t("tab.build.builder.gestao")}</Link></p>
      <h1>{t("site.ext.new")}</h1>
      <p className="sub">{t("site.ext.lead")}</p>
      {plan?.is_pro ? <ExternalProjectForm /> : <ProNotice message={t("site.ext.proOnly")} t={t} />}
    </>
  );
}
