import { JOURNEY_PHASES } from "@easyhouse/shared";
import { getT } from "@/lib/i18n";
import { getMediatorPortfolio } from "@/lib/build/casa";
import { Journey, familyAlert, familyNext } from "@/components/build/bits";
import { Avatar } from "@/components/ui/Form";
import { FamilyActions } from "./FamilyActions";

// /construir/mediadora/familias — V.casa_mediador_carteira
export default async function Page() {
  const [t, families] = await Promise.all([getT(), getMediatorPortfolio()]);
  const alerts = families.filter((f) => familyAlert(t, f)).length;

  return (
    <>
      <h1>{t("build.med.title")}</h1>
      <p className="sub">
        {t(families.length === 1 ? "build.med.families.one" : "build.med.families.other", { n: families.length })}{" "}
        {t(alerts === 1 ? "build.med.alerts.one" : "build.med.alerts.other", { n: alerts })}
      </p>
      <div className="list">
        {families.map((f) => {
          const alert = familyAlert(t, f);
          return (
            <div className="panel" key={f.id} data-testid="family-card">
              <div className="row" style={{ justifyContent: "space-between" }}>
                <div className="row">
                  <Avatar name={f.name} small />
                  <div>
                    <h2 style={{ margin: 0 }}>{f.name}</h2>
                    <div className="meta">
                      {f.municipality}, {f.district} · {t("build.med.phase", { n: f.stage + 1, phase: t(`build.phase.${JOURNEY_PHASES[f.stage] ?? "meet"}`) })}
                    </div>
                  </div>
                </div>
                {alert && <span className="bd warn">{alert}</span>}
              </div>
              <Journey stage={f.stage} t={t} />
              <p><b>{t("build.med.next")}</b> {familyNext(t, f)}</p>
              <FamilyActions family={{ id: f.id, name: f.name, stage: f.stage, unread: f.unread, hasAlert: !!alert }} />
            </div>
          );
        })}
      </div>
      {!families.length && <p className="meta">{t("build.med.none")}</p>}
    </>
  );
}
