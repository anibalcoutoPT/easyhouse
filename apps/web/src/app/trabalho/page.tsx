import { redirect } from "next/navigation";
import { roleIn } from "@easyhouse/shared";
import { getAccess } from "@/lib/access";
import { getLocale, getT } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";
import { Note } from "@/components/ui/Note";
import { WorkPublicFrame } from "./WorkPublicFrame";

// /trabalho — entrada da área Trabalho: quem já tem papel vai para os seus ecrãs; os outros escolhem
// "Procuro trabalho" (percurso público) ou "Quero contratar" (perfil profissional, com conta).
export default async function Page({ searchParams }: { searchParams: Promise<{ apagado?: string }> }) {
  const me = await getAccess();
  const sp = await searchParams;
  const role = me ? roleIn(me.access, "work") : null;
  if (role === "business") redirect("/trabalho/recrutar/ofertas");
  if (role === "worker" || role === "self_employed") redirect("/trabalho/procuro/ofertas");
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  return (
    <WorkPublicFrame title={t("work.home.title")} locale={locale}>
      {sp.apagado && <Note>{t("work.cv.deleted")}</Note>}
      <p className="meta">{t("work.home.sub")}</p>
      <div className="wgrid two">
        <div className="wbox">
          <b>{t("work.home.seek.title")}</b>
          <span className="meta">{t("work.home.seek.body")}</span>
          <Button href="/trabalho/comecar">{t("work.home.seek.cta")}</Button>
        </div>
        <div className="wbox">
          <b>{t("work.home.hire.title")}</b>
          <span className="meta">{t("work.home.hire.body")}</span>
          <Button variant="ghost" href="/trabalho/empresa">{t("work.home.hire.cta")}</Button>
        </div>
      </div>
      {!me && <p className="meta"><a href="/login?next=/trabalho">{t("work.home.login")}</a></p>}
    </WorkPublicFrame>
  );
}
