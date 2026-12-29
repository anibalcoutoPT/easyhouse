import Link from "next/link";
import { OFFICIAL_LINKS } from "@easyhouse/shared";
import { getT } from "@/lib/i18n";
import { Panel } from "@/components/ui/Form";
import { Note } from "@/components/ui/Note";

// /trabalho/procuro/legal — "Trabalhar legalmente em Portugal": texto estático e curto, links oficiais e sinais de
// alerta. Nada é guardado.
const LINKS = [
  { key: "finances", href: OFFICIAL_LINKS.finances },
  { key: "socialSecurity", href: OFFICIAL_LINKS.socialSecurity },
  { key: "sns24", href: OFFICIAL_LINKS.sns24 },
  { key: "govPt", href: OFFICIAL_LINKS.govPt },
  { key: "aima", href: OFFICIAL_LINKS.aima },
  { key: "impic", href: OFFICIAL_LINKS.impicSearch },
] as const;
const ALERTS = ["money", "passport", "noContract", "pay"] as const;

export default async function Page() {
  const t = await getT();
  return (
    <>
      <h1>{t("tab.work.worker.legal")}</h1>
      <p className="sub">{t("work.legal.sub")}</p>
      <Panel title={t("work.legal.steps")}>
        <ol className="wsteps">
          {(["nif", "ss", "sns", "residence"] as const).map((k) => <li key={k}>{t(`work.legal.step.${k}`)}</li>)}
        </ol>
      </Panel>
      <Panel title={t("work.legal.links")}>
        <ul className="wlinks">
          {LINKS.map((l) => (
            <li key={l.key}>
              <a href={l.href} target="_blank" rel="noopener noreferrer"><b>{t(`work.legal.link.${l.key}`)}</b></a>
              <span className="meta"> — {t(`work.legal.link.${l.key}.what`)}</span>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel tint title={t("work.legal.alerts")}>
        <ul className="wsteps">
          {ALERTS.map((k) => <li key={k}>{t(`work.legal.alert.${k}`)}</li>)}
        </ul>
        <p>{t("work.legal.alertsAction")} <Link href="/trabalho/procuro/candidaturas">{t("tab.work.worker.candidaturas")}</Link></p>
      </Panel>
      <Note>{t("work.legal.nothingSaved")}</Note>
    </>
  );
}
