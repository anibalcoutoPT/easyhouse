import { getLocale, getT } from "@/lib/i18n";
import { getBuildRevenueByProject } from "@/lib/build/casa";
import { eur } from "@/lib/build/labels";

// /admin/direcao/receita-construir — parte "Obra em curso" de V.casa_admin_receita: o faturado vem das taxas
// registadas na caução simulada (escrow_movements) e sobe quando a fiscal aprova uma etapa.
// As hipóteses editáveis do cenário anual chegam com o backoffice de Construir.
export default async function Page() {
  const [t, locale, projects] = await Promise.all([getT(), getLocale(), getBuildRevenueByProject()]);
  const billed = projects.reduce((a, p) => a + p.mediationBilledCents + p.successBilledCents, 0);

  return (
    <>
      <h1>{t("admin.buildRevenue.title", { amount: eur(billed, locale) })}</h1>
      <p className="sub">{t("admin.buildRevenue.sub")}</p>
      {projects.map((p) => (
        <div className="panel" key={p.id} style={{ marginBottom: 16 }}>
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
                  <td>{t("admin.buildRevenue.mediationBase", { pct: Number(p.mediation_fee_pct).toLocaleString(locale === "en" ? "en-GB" : "pt-PT"), value: eur(p.contract_value_cents, locale) })}</td>
                  <td className="n">{eur(p.mediationTotalCents, locale)}</td>
                  <td className="n">{eur(p.mediationBilledCents, locale)}</td>
                </tr>
                <tr>
                  <td>{t("admin.buildRevenue.success")}</td>
                  <td>{t("admin.buildRevenue.successBase", { pct: Number(p.success_fee_pct).toLocaleString(locale === "en" ? "en-GB" : "pt-PT"), paid: p.paidPct })}</td>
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
      {!projects.length && <p className="meta">{t("admin.buildRevenue.none")}</p>}
    </>
  );
}
