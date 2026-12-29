"use client";
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { OFFER_NOTES_MAX, isoDateIn, type OfferRow } from "@easyhouse/shared";
import { LOCALES, t as translate, type Locale } from "@easyhouse/i18n";
import { useCatalog, useCatalogIn } from "@/lib/catalog-client";
import { useT } from "@/lib/i18n-client";
import { Button } from "@/components/ui/Button";
import { Field, Panel, Toggle } from "@/components/ui/Form";
import { Note } from "@/components/ui/Note";
import { contractLabel, payLabel, requirementLabels, startLabel, tradesTitle } from "@/components/work/offer";
import { createOffer } from "../actions";

// Nova oferta: primeiro Emprego ou Subempreitada (os campos mudam); salário obrigatório em emprego;
// "Assim vê o trabalhador" com troca de língua; publicar → publicada, ou em revisão com o motivo.
type Kind = "employment" | "subcontract";
const eur = (v: string) => Math.round(Number(v.replace(",", ".")) * 100) || null;

export function OfferForm({ businessName, canSubcontract, municipalities, districts }: {
  businessName: string;
  canSubcontract: boolean;
  districts: { code: string; name: string }[];
  municipalities: { code: string; district_code: string; name: string }[];
}) {
  const t = useT();
  const cat = useCatalog();
  const [pending, start] = useTransition();
  const [kind, setKind] = useState<Kind | null>(null);
  const [trades, setTrades] = useState<string[]>([]);
  const [vacancies, setVacancies] = useState("1");
  const [district, setDistrict] = useState("");
  const [concelho, setConcelho] = useState("");
  const [startDate, setStartDate] = useState(isoDateIn(7));
  const [contract, setContract] = useState<"permanent" | "fixed_term">("fixed_term");
  const [months, setMonths] = useState("6");
  const [schedule, setSchedule] = useState<"full_time" | "part_time">("full_time");
  const [salMin, setSalMin] = useState("");
  const [salMax, setSalMax] = useState("");
  const [priceMode, setPriceMode] = useState<"fixed" | "quote">("quote");
  const [price, setPrice] = useState("");
  const [includes, setIncludes] = useState<string[]>([]);
  const [reqs, setReqs] = useState<Record<string, boolean | number>>({});
  const [notes, setNotes] = useState("");
  const [lang, setLang] = useState<Locale>("ro");
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ id: string; status: string; reason: string | null } | null>(null);
  const concelhos = useMemo(() => municipalities.filter((m) => m.district_code === district), [municipalities, district]);
  const pcat = useCatalogIn(lang);
  const pt = (k: `${string}.${string}`, v?: Record<string, string | number>) => translate(k as never, lang, v);
  const toggle = (list: string[], k: string) => (list.includes(k) ? list.filter((x) => x !== k) : [...list, k]);

  if (result) {
    return (
      <div data-testid="offer-result" data-status={result.status}>
        {result.status === "published"
          ? <Note>{t("work.biz.published")}</Note>
          : <Note tone="warning">{t("work.biz.inReview")} {t("work.biz.reviewReason", { terms: (result.reason ?? "").replace(/^banned_terms:/, "").split(",").map((k) => cat.label("banned_terms", k)).join(", ") })}</Note>}
        <p><Link href={`/trabalho/recrutar/ofertas/${result.id}`}>{t("work.biz.openOffer")}</Link></p>
      </div>
    );
  }

  if (!kind) {
    return (
      <>
        <h2>{t("work.biz.chooseKind")}</h2>
        <div className="wgrid two">
          <button type="button" className="wbox" onClick={() => setKind("employment")}><b>{t("work.offers.employment")}</b><span className="meta">{t("work.biz.kindEmploymentBody")}</span></button>
          <button type="button" className="wbox" disabled={!canSubcontract} onClick={() => setKind("subcontract")}>
            <b>{t("work.offers.subcontract")}</b><span className="meta">{canSubcontract ? t("work.biz.kindSubcontractBody") : t("work.err.cannotPublish")}</span>
          </button>
        </div>
      </>
    );
  }

  const employment = kind === "employment";
  const draft: OfferRow = {
    id: "preview", kind, trade_keys: trades, vacancies: Number(vacancies) || 1, concelho_id: concelho,
    concelho_name: municipalities.find((m) => m.code === concelho)?.name ?? "—",
    district_name: districts.find((d) => d.code === district)?.name ?? "", start_date: startDate,
    contract_type: employment ? contract : null, duration_months: employment && contract === "fixed_term" ? Number(months) : null,
    schedule: employment ? schedule : null, salary_min_cents: employment ? eur(salMin) : null, salary_max_cents: employment ? eur(salMax) : null,
    price_mode: employment ? null : priceMode, price_value_cents: !employment && priceMode === "fixed" ? eur(price) : null,
    include_keys: includes, requirements: reqs, notes: notes || null, published_at: null, business_id: "", business_name: businessName,
    business_kind: "company", impic_number: null, impic_kind: null, verified_at: null, my_response_status: null,
  };
  const valid = trades.length > 0 && concelho && startDate && (employment ? eur(salMin) && eur(salMax) : priceMode === "quote" || eur(price));

  const submit = () =>
    start(async () => {
      setError("");
      const res = await createOffer({
        kind, trades, vacancies: Number(vacancies) || 1, concelho_id: concelho, start_date: startDate,
        contract_type: draft.contract_type, duration_months: draft.duration_months, schedule: draft.schedule,
        salary_min_cents: draft.salary_min_cents, salary_max_cents: draft.salary_max_cents,
        price_mode: draft.price_mode, price_value_cents: draft.price_value_cents, includes, requirements: reqs, notes: notes.trim() || null,
      });
      if (!res.ok) return setError(t(res.error as `${string}.${string}`));
      setResult(res);
    });

  return (
    <div className="wdetail">
      <div>
        <p><button type="button" className="tb" onClick={() => setKind(null)}>← {employment ? t("work.offers.employment") : t("work.offers.subcontract")}</button></p>
        <Panel title={t("work.offer.f.kind")}>
          <fieldset className="wfs">
            <legend>{t("work.biz.trades")}</legend>
            <div className="chips">
              {cat.items("trades").map((it) => (
                <button key={it.key} type="button" className="chip" aria-pressed={trades.includes(it.key)} onClick={() => setTrades(toggle(trades, it.key))}>
                  {cat.label("trades", it.key)}
                </button>
              ))}
            </div>
          </fieldset>
          <Field label={t("work.biz.vacancies")}><input type="number" min={1} max={50} value={vacancies} onChange={(e) => setVacancies(e.target.value)} /></Field>
          <Field label={t("work.onb.where.district")}>
            <select value={district} onChange={(e) => { setDistrict(e.target.value); setConcelho(""); }}>
              <option value="">{t("work.onb.where.choose")}</option>
              {districts.map((d) => <option key={d.code} value={d.code}>{d.name}</option>)}
            </select>
          </Field>
          {district && (
            <Field label={t("work.biz.concelho")}>
              <select value={concelho} onChange={(e) => setConcelho(e.target.value)}>
                <option value="">{t("work.onb.where.choose")}</option>
                {concelhos.map((m) => <option key={m.code} value={m.code}>{m.name}</option>)}
              </select>
            </Field>
          )}
          <Field label={t("work.offer.f.start")}><input type="date" value={startDate} min={isoDateIn(0)} onChange={(e) => setStartDate(e.target.value)} /></Field>
        </Panel>

        {employment ? (
          <Panel title={t("work.offer.f.contract")}>
            <Field label={t("work.biz.contractType")}>
              <select value={contract} onChange={(e) => setContract(e.target.value as typeof contract)}>
                <option value="fixed_term">{t("work.biz.fixedTerm")}</option>
                <option value="permanent">{t("work.offer.permanent")}</option>
              </select>
            </Field>
            {contract === "fixed_term" && <Field label={t("work.biz.months")}><input type="number" min={1} max={60} value={months} onChange={(e) => setMonths(e.target.value)} /></Field>}
            <Field label={t("work.biz.schedule")}>
              <select value={schedule} onChange={(e) => setSchedule(e.target.value as typeof schedule)}>
                <option value="full_time">{t("work.biz.fullTime")}</option>
                <option value="part_time">{t("work.offer.partTime")}</option>
              </select>
            </Field>
            <Field label={t("work.biz.salaryMin")}><input inputMode="decimal" value={salMin} onChange={(e) => setSalMin(e.target.value)} /></Field>
            <Field label={t("work.biz.salaryMax")}><input inputMode="decimal" value={salMax} onChange={(e) => setSalMax(e.target.value)} /></Field>
            <p className="meta">{t("work.biz.salaryHelp")}</p>
          </Panel>
        ) : (
          <Panel title={t("work.offer.f.pay")}>
            <Field label={t("work.biz.priceMode")}>
              <select value={priceMode} onChange={(e) => setPriceMode(e.target.value as typeof priceMode)}>
                <option value="quote">{t("work.offer.priceQuote")}</option>
                <option value="fixed">{t("work.biz.priceFixed")}</option>
              </select>
            </Field>
            {priceMode === "fixed" && <Field label={t("work.biz.priceValue")}><input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>}
          </Panel>
        )}

        <Panel title={t("work.offer.f.includes")}>
          <div className="chips">
            {cat.items("job_includes").map((it) => (
              <button key={it.key} type="button" className="chip" aria-pressed={includes.includes(it.key)} onClick={() => setIncludes(toggle(includes, it.key))}>
                {cat.label("job_includes", it.key)}
              </button>
            ))}
          </div>
        </Panel>
        <Panel title={t("work.offer.f.requirements")}>
          {cat.items("job_requirements").map((it) => {
            const numeric = it.extra.type === "years" || it.key === "min_experience";
            return numeric ? (
              <Field key={it.key} label={cat.label("job_requirements", it.key)}>
                <input type="number" min={0} max={60} value={Number(reqs[it.key] ?? 0)}
                  onChange={(e) => setReqs((r) => ({ ...r, [it.key]: Math.max(0, Math.min(60, Number(e.target.value) || 0)) }))} />
              </Field>
            ) : (
              <Toggle key={it.key} label={cat.label("job_requirements", it.key)} checked={Boolean(reqs[it.key])}
                onChange={(e) => setReqs((r) => ({ ...r, [it.key]: e.target.checked }))} />
            );
          })}
        </Panel>
        <Panel title={t("work.offer.notes")}>
          <Field label={t("work.biz.notesLabel", { max: OFFER_NOTES_MAX })}>
            <textarea value={notes} maxLength={OFFER_NOTES_MAX} rows={4} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <p className="meta">{t("work.biz.notesHelp")}</p>
        </Panel>
        {error && <p className="err" role="alert">{error}</p>}
        <div className="row"><Button onClick={submit} disabled={pending || !valid}>{t("work.biz.publish")}</Button></div>
      </div>

      <aside className="panel" data-testid="worker-preview" lang={lang}>
        <h2>{t("work.biz.preview")}</h2>
        <Field label={t("work.biz.previewLang")}>
          <select value={lang} onChange={(e) => setLang(e.target.value as Locale)}>
            {LOCALES.map((l) => <option key={l} value={l}>{String(cat.items("ui_languages").find((x) => x.key === l)?.extra.native_name ?? l)}</option>)}
          </select>
        </Field>
        <div className="card wcard">
          <div className="nm">{trades.length ? tradesTitle(pcat, pt, draft) : "—"}</div>
          <div className="meta">{draft.concelho_name}{draft.district_name ? ` · ${draft.district_name}` : ""}</div>
          <div className="wpay">{payLabel(pt, lang, draft)}</div>
          <div className="meta">{contractLabel(pt, draft)} · {startLabel(pt, lang, startDate)}</div>
          {includes.length > 0 && <div className="meta">{includes.map((k) => pcat.label("job_includes", k)).join(", ")}</div>}
          {Object.keys(reqs).length > 0 && <div className="meta">{requirementLabels(pcat, pt, reqs).join(", ")}</div>}
          {notes && <p lang="pt-PT" className="meta">{notes} — <i>{pt("work.offer.notesByCompany")}</i></p>}
        </div>
      </aside>
    </div>
  );
}
