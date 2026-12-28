import { quickAnalysis } from "@easyhouse/shared";
import { getLocale, getT } from "@/lib/i18n";
import { districtPriceRange, getBuildCatalog, getMyFamily, listQuoteRequests } from "@/lib/build/data";
import { budgetLabel, eur, fdate, num, solutionLabel, typologyLabel } from "@/lib/build/labels";
import { EmptyState } from "@/components/ui/EmptyState";
import { QuoteActions } from "./QuoteActions";
import { getCatalog } from "@/lib/catalog";

// /construir/familia/orcamentos — V.casa_familia_pedidos + quoteView. Normalizados: os mesmos 20 capítulos.
const STATUS_TONE = { sent: "", quoted: "cg", accepted: "eco", declined: "bad" } as const;

export default async function Page() {
  const [t, locale, family, catalog] = await Promise.all([getT(), getLocale(), getMyFamily(), getBuildCatalog()]);
  const cat = await getCatalog();
  if (!family) return <EmptyState icon="home" title={t("build.noFamily")} body={t("build.noFamilyBody")} />;
  const requests = await listQuoteRequests();
  const mediatorFirst = family.mediator?.name.split(" ")[0] ?? "";
  const order = new Map(catalog.chapters.map((c) => [c.key, c.sort]));
  const chapterName = (k: string) => cat.label("quote_chapters", k);

  const rows = await Promise.all(requests.map(async (r) => {
    if (!r.quote) return { r, analysis: null as string[] | null };
    // "Análise rápida do assistente": regra determinística (quickAnalysis) com o €/m² do distrito.
    const a = quickAnalysis(r.quote.lines, r.area_m2, await districtPriceRange(r.district), catalog.simulator);
    const lines = [t("build.analysis.intro", { ref: r.ref, total: eur(a.totalCents, locale) })];
    if (a.excluded.length) {
      lines.push(t("build.analysis.excluded", { list: a.excluded.map(chapterName).join(", "), extra: eur(a.extraCents, locale) }));
    }
    if (a.renewablesNotIncluded) lines.push(t("build.analysis.renewables"));
    if (a.verdict !== "unknown") {
      lines.push(t(`build.analysis.price.${a.verdict}`, { price: num(a.pricePerM2Cents, locale), district: r.district }));
    }
    lines.push(t("build.analysis.suggestion", { name: mediatorFirst }));
    return { r, analysis: lines };
  }));

  return (
    <>
      <h1>{t("tab.build.family.orcamentos")}</h1>
      <p className="sub">{t("build.quotes.sub", { name: mediatorFirst })}</p>
      {!rows.length && <p className="meta">{t("build.quotes.empty")}</p>}
      <div className="list">
        {rows.map(({ r, analysis }) => {
          const q = r.quote;
          const lines = q ? [...q.lines].sort((a, b) => (order.get(a.chapter_key) ?? 0) - (order.get(b.chapter_key) ?? 0)) : [];
          const excluded = lines.filter((l) => l.state === "excluded");
          return (
            <div className="panel" key={r.id} data-testid="quote-request" data-ref={r.ref}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <div>
                  <h2>{r.ref} · {typologyLabel(cat, r.typology)} {solutionLabel(cat, r.solution)}, {r.area_m2} m²</h2>
                  <div className="meta">
                    {r.builder?.trading_name} · {t("build.quotes.sentOn", { date: fdate(r.created_at) })} · {budgetLabel(t, locale, r.budget_min_cents, r.budget_max_cents)}
                  </div>
                </div>
                <span className={`bd ${STATUS_TONE[r.status]}`}>{t(`build.requestStatus.${r.status}`)}</span>
              </div>
              {q && (
                <>
                  <div className="row" style={{ margin: "12px 0" }}>
                    <div className="big" style={{ fontSize: 34 }} data-testid="quote-total">{eur(q.total_turnkey_cents, locale)}</div>
                    <span className="meta">{t("build.quotes.meta", { weeks: q.weeks, date: fdate(q.valid_until) })}</span>
                  </div>
                  {excluded.length > 0 && (
                    <p className="bd warn" style={{ display: "inline-block", whiteSpace: "normal" }}>
                      {t("build.quotes.excluded", { list: excluded.map((l) => chapterName(l.chapter_key)).join(", ") })}
                    </p>
                  )}
                  <details style={{ margin: "10px 0" }}>
                    <summary style={{ cursor: "pointer", fontWeight: 700, minHeight: 32 }}>{t("build.quotes.seeChapters")}</summary>
                    <div className="scroll">
                      <table>
                        <thead>
                          <tr>
                            <th scope="col">{t("build.chapter")}</th>
                            <th scope="col">{t("build.state")}</th>
                            <th scope="col" className="n">{t("build.amount")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {lines.map((l) => (
                            <tr key={l.chapter_key}>
                              <td>{chapterName(l.chapter_key)}</td>
                              <td style={l.state === "excluded" ? { color: "var(--bad)" } : undefined}>{t(`build.lineState.${l.state}`)}</td>
                              <td className="n">{l.state === "excluded" ? "–" : eur(l.amount_cents, locale)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                </>
              )}
              <QuoteActions requestId={r.id} status={r.status} reviewed={r.reviewed} analysis={analysis} mediatorFirst={mediatorFirst} />
            </div>
          );
        })}
      </div>
    </>
  );
}
