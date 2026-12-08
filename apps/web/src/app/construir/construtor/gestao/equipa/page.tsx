import Link from "next/link";
import { getT } from "@/lib/i18n";
import { getCrew, getMyWorks, getTeamCode } from "@/lib/site/data";
import { CrewManager } from "../ui";

// /construir/construtor/gestao/equipa — A minha equipa (ecrã 5, web): código do construtor, pessoas, PIN, obras.
export default async function Page() {
  const [t, crew, works, teamCode] = await Promise.all([getT(), getCrew(), getMyWorks(), getTeamCode()]);
  return (
    <>
      <p className="meta"><Link href="/construir/construtor/gestao">{t("tab.build.builder.gestao")}</Link></p>
      <h1>{t("site.crew.title")}</h1>
      <p className="sub">{t("site.crew.lead")}</p>
      <CrewManager crew={crew} teamCode={teamCode}
        works={works.filter((w) => w.active && w.writable).map((w) => ({ work_id: w.work_id, title: w.title }))} />
    </>
  );
}
