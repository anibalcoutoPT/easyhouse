import { getLocale, getT } from "@/lib/i18n";
import { requireSuperadmin } from "@/lib/admin/guard";
import { getBuildRevenue } from "@/lib/admin/build";
import { eur } from "@/lib/build/labels";
import { BuildRevenueView } from "./BuildRevenueView";
import { ProBlock } from "./ProBlock";

// V.casa_admin_receita — só Direção (verificado aqui, no layout de /admin/direcao e no RLS de settings).
// Cenário anual com hipóteses editáveis, faturado por obra (taxas registadas na caução simulada, que sobem
// quando a fiscal aprova uma etapa: 1,5 % por etapa paga, metade da mediação na adjudicação e a outra nas chaves)
// e faturado por mediadora.
export default async function Page() {
  await requireSuperadmin();
  const [t, locale, data] = await Promise.all([getT(), getLocale(), getBuildRevenue()]);
  const pctLabel = (v: number) => Number(v).toLocaleString(locale === "en" ? "en-GB" : "pt-PT");

  return (
    <>
      <BuildRevenueView hypotheses={data.hypotheses} fees={data.fees} />

      <ProBlock />

      <h2 data-testid="revenue-billed-total">{t("admin.buildRevenue.billedTitle", { amount: eur(data.billedCents, locale) })}</h2>

      {data.projects.map((p) => (
        <div className="panel" key={p.id} style={{ marginBottom: 16 }} data-testid="revenue-project">
          <h2>{t("admin.buildRevenue.project", { title: p.title, place: p.municipality })}</h2>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>{t("admin.buildRevenue.col.revenue")}</th>
                  <th>{t("admin.buildRevenue.col.base")}</th>
                  <th className="n">{t("admin.buildRevenue.col.total")}</th>
                  <th className="n">{t("admin.buildRevenue.col.billed")}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{t("admin.buildRevenue.mediation")}</td>
                  <td>{t("admin.buildRevenue.mediationBase", { pct: pctLabel(p.mediation_fee_pct), value: eur(p.contract_value_cents, locale) })}</td>
                  <td className="n">{eur(p.mediationTotalCents, locale)}</td>
                  <td className="n">{eur(p.mediationBilledCents, locale)}</td>
                </tr>
                <tr>
                  <td>{t("admin.buildRevenue.success")}</td>
                  <td>{t("admin.buildRevenue.successBase", { pct: pctLabel(p.success_fee_pct), paid: p.paidPct })}</td>
                  <td className="n">{eur(p.successTotalCents, locale)}</td>
                  <td className="n">{eur(p.successBilledCents, locale)}</td>
                </tr>
                <tr>
                  <td><b>{t("admin.buildRevenue.total")}</b></td>
                  <td></td>
                  <td className="n"><b>{eur(p.mediationTotalCents + p.successTotalCents, locale)}</b></td>
                  <td className="n"><b data-testid="revenue-billed">{eur(p.mediationBilledCents + p.successBilledCents, locale)}</b></td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="note">{t("admin.buildRevenue.note")}</p>
        </div>
      ))}
      {!data.projects.length && <p className="meta">{t("admin.buildRevenue.none")}</p>}

      <div className="panel">
        <h2>{t("admin.buildRevenue.byMediator")}</h2>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>{t("admin.buildRevenue.col.mediator")}</th>
                <th className="n">{t("admin.buildRevenue.col.works")}</th>
                <th className="n">{t("admin.buildRevenue.col.contract")}</th>
                <th className="n">{t("admin.buildRevenue.col.billed")}</th>
              </tr>
            </thead>
            <tbody>
              {data.byMediator.map((m) => (
                <tr key={m.id ?? "none"} data-testid="revenue-mediator" data-name={m.name}>
                  <td>{m.name || t("admin.buildRevenue.noMediator")}</td>
                  <td className="n">{m.works}</td>
                  <td className="n">{eur(m.contractCents, locale)}</td>
                  <td className="n" data-testid="revenue-mediator-billed">{eur(m.billedCents, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
