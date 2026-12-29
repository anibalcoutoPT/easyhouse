"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MAX_WORK_AREAS, YEAR_BANDS, isoDateIn, type YearBand } from "@easyhouse/shared";
import { useCatalog } from "@/lib/catalog-client";
import { useLocale, useT } from "@/lib/i18n-client";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Form";
import { saveLangChoice } from "@/lib/lang-cookie";
import { finishOnboarding } from "../actions";

// Percurso "Procuro trabalho" (Parte 3): língua → ofícios → onde → quando → conta. Os ofícios e a zona vêm da base
// de dados; nada fica guardado antes do último passo.

type Step = "lang" | "trades" | "where" | "when" | "account";
const STEPS: Step[] = ["lang", "trades", "where", "when", "account"];
type Start = "now" | "twoWeeks" | "date";

export function Onboarding({ account, districts, municipalities }: {
  account: { name: string; email: string } | null;
  districts: { code: string; name: string }[];
  municipalities: { code: string; district_code: string; name: string }[];
}) {
  const t = useT();
  const locale = useLocale();
  const cat = useCatalog();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [step, setStep] = useState<Step>("lang");
  const [trades, setTrades] = useState<Record<string, YearBand | null>>({});
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestion, setSuggestion] = useState("");
  const [district, setDistrict] = useState("");
  const [whole, setWhole] = useState(false);
  const [areas, setAreas] = useState<string[]>([]);
  const [startKind, setStartKind] = useState<Start | null>(null);
  const [date, setDate] = useState("");
  const [name, setName] = useState(account?.name ?? "");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [sentEmail, setSentEmail] = useState(false);

  const langs = cat.items("ui_languages");
  const tradeItems = cat.items("trades");
  const concelhos = useMemo(() => municipalities.filter((m) => m.district_code === district), [municipalities, district]);
  const idx = STEPS.indexOf(step);

  const chooseLang = (key: string) => {
    saveLangChoice(key);
    router.refresh();
    setStep("trades");
  };
  const toggleTrade = (key: string) =>
    setTrades((cur) => {
      const next = { ...cur };
      if (key in next) delete next[key];
      else next[key] = null;
      return next;
    });
  const toggleArea = (code: string) =>
    setAreas((cur) => (cur.includes(code) ? cur.filter((c) => c !== code) : cur.length >= MAX_WORK_AREAS ? cur : [...cur, code]));

  const tradesOk = Object.keys(trades).length > 0 && Object.values(trades).every((b) => b !== null);
  const whereOk = Boolean(district) && (whole || areas.length > 0);
  const whenOk = startKind === "now" || startKind === "twoWeeks" || (startKind === "date" && /^\d{4}-\d{2}-\d{2}$/.test(date));
  const accountOk = consent && (account ? true : name.trim().length >= 2 && /\S+@\S+\.\S+/.test(email) && password.length >= 8);

  const availableFrom = startKind === "now" ? isoDateIn(0) : startKind === "twoWeeks" ? isoDateIn(14) : date;

  const submit = () =>
    start(async () => {
      setError("");
      const res = await finishOnboarding({
        display_name: account?.name || name,
        available_from: availableFrom || null,
        languages: [locale],
        driving_licence: "none",
        safety_training: false,
        about: null,
        visible: true,
        whole_district_id: whole ? district : null,
        areas: whole ? [] : areas,
        trades: Object.entries(trades).map(([key, band]) => ({ key, years: YEAR_BANDS.find((b) => b.id === band)?.years ?? 1 })),
        consent: true,
        suggestion: suggestion.trim() || undefined,
        account: account ? undefined : { name, email, password },
      });
      if (!res.ok) return setError(t(res.error as `${string}.${string}`));
      if ("confirmEmail" in res) setSentEmail(true);
    });

  if (sentEmail) {
    return (
      <div className="wstep">
        <h2>{t("work.onb.sent.title")}</h2>
        <p className="meta">{t("work.onb.sent.body")}</p>
      </div>
    );
  }

  return (
    <div className="wstep">
      <ol className="wdots" aria-label={t("work.onb.progress", { n: idx + 1, total: STEPS.length })}>
        {STEPS.map((s, i) => (
          <li key={s} className={i < idx ? "done" : i === idx ? "now" : undefined} aria-current={i === idx ? "step" : undefined}>
            <span className="sr-only">{t(`work.onb.step.${s}`)}</span>
          </li>
        ))}
      </ol>

      {step === "lang" && (
        <>
          <h2>{t("work.onb.lang.title")}</h2>
          <div className="wgrid langs">
            {langs.map((l) => (
              <button key={l.key} type="button" className="wbox" lang={l.key} aria-pressed={locale === l.key} onClick={() => chooseLang(l.key)}>
                <b>{String(l.extra.native_name ?? l.key)}</b>
              </button>
            ))}
          </div>
        </>
      )}

      {step === "trades" && (
        <>
          <h2>{t("work.onb.trades.title")}</h2>
          <p className="meta">{t("work.onb.trades.sub")}</p>
          <div className="wgrid" role="group" aria-label={t("work.onb.trades.title")}>
            {tradeItems.map((it) => {
              const on = it.key in trades;
              return (
                <div key={it.key} className={on ? "wbox on" : "wbox"}>
                  <label className="wcheck">
                    <input type="checkbox" checked={on} onChange={() => toggleTrade(it.key)} />
                    <b>{cat.label("trades", it.key)}</b>
                  </label>
                  {on && (
                    <div className="wbands" role="group" aria-label={t("work.onb.trades.years", { trade: cat.label("trades", it.key) })}>
                      {YEAR_BANDS.map((b) => (
                        <button key={b.id} type="button" className="chip" aria-pressed={trades[it.key] === b.id}
                          onClick={() => setTrades((cur) => ({ ...cur, [it.key]: b.id }))}>
                          {t(`work.years.${b.id}`)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {suggestOpen ? (
            <Field label={t("work.onb.trades.suggestLabel")}>
              <input value={suggestion} maxLength={80} onChange={(e) => setSuggestion(e.target.value)} />
            </Field>
          ) : (
            <button type="button" className="tb" onClick={() => setSuggestOpen(true)}>{t("work.onb.trades.suggest")}</button>
          )}
        </>
      )}

      {step === "where" && (
        <>
          <h2>{t("work.onb.where.title")}</h2>
          <Field label={t("work.onb.where.district")}>
            <select value={district} onChange={(e) => { setDistrict(e.target.value); setAreas([]); setWhole(false); }}>
              <option value="">{t("work.onb.where.choose")}</option>
              {districts.map((d) => <option key={d.code} value={d.code}>{d.name}</option>)}
            </select>
          </Field>
          {district && (
            <>
              <label className="wcheck big">
                <input type="checkbox" checked={whole} onChange={(e) => setWhole(e.target.checked)} />
                <b>{t("work.onb.where.whole")}</b>
              </label>
              {!whole && (
                <>
                  <p className="meta">{t("work.onb.where.max", { n: areas.length, max: MAX_WORK_AREAS })}</p>
                  <div className="wgrid small" role="group" aria-label={t("work.onb.where.concelhos")}>
                    {concelhos.map((m) => (
                      <label key={m.code} className={areas.includes(m.code) ? "wbox on" : "wbox"}>
                        <span className="wcheck">
                          <input type="checkbox" checked={areas.includes(m.code)} onChange={() => toggleArea(m.code)}
                            disabled={!areas.includes(m.code) && areas.length >= MAX_WORK_AREAS} />
                          {m.name}
                        </span>
                      </label>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </>
      )}

      {step === "when" && (
        <>
          <h2>{t("work.onb.when.title")}</h2>
          <div className="wgrid">
            {(["now", "twoWeeks", "date"] as Start[]).map((k) => (
              <button key={k} type="button" className="wbox" aria-pressed={startKind === k} onClick={() => setStartKind(k)}>
                <b>{t(`work.onb.when.${k}`)}</b>
              </button>
            ))}
          </div>
          {startKind === "date" && (
            <Field label={t("work.onb.when.dateLabel")}>
              <input type="date" value={date} min={isoDateIn(0)} onChange={(e) => setDate(e.target.value)} />
            </Field>
          )}
        </>
      )}

      {step === "account" && (
        <>
          <h2>{t("work.onb.account.title")}</h2>
          {account ? (
            <p className="meta">{t("work.onb.account.using", { email: account.email })}</p>
          ) : (
            <>
              <Field label={t("work.onb.account.name")}>
                <input value={name} autoComplete="name" onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label={t("work.onb.account.email")}>
                <input type="email" value={email} autoComplete="email" onChange={(e) => setEmail(e.target.value)} />
              </Field>
              <Field label={t("work.onb.account.password")}>
                <input type="password" value={password} autoComplete="new-password" minLength={8} onChange={(e) => setPassword(e.target.value)} />
              </Field>
              <p className="meta">{t("work.onb.account.passwordHint")}</p>
            </>
          )}
          <label className="wcheck">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>{t("work.onb.consent")}</span>
          </label>
          <details className="wmore">
            <summary>{t("work.onb.consentMore")}</summary>
            <p>{t("work.onb.consentText1")}</p>
            <p>{t("work.onb.consentText2")}</p>
            <p>{t("work.onb.consentText3")}</p>
          </details>
          <p className="meta">{t("work.onb.account.later")}</p>
        </>
      )}

      {error && <p className="err" role="alert">{error}</p>}

      <div className="row">
        {idx > 0 && (
          <Button variant="ghost" onClick={() => setStep(STEPS[idx - 1]!)} disabled={pending}>{t("work.back")}</Button>
        )}
        {step !== "lang" && step !== "account" && (
          <Button onClick={() => setStep(STEPS[idx + 1]!)}
            disabled={(step === "trades" && !tradesOk) || (step === "where" && !whereOk) || (step === "when" && !whenOk)}>
            {t("work.next")}
          </Button>
        )}
        {step === "lang" && <Button onClick={() => setStep("trades")}>{t("work.next")}</Button>}
        {step === "account" && (
          <Button onClick={submit} disabled={!accountOk || pending}>{t("work.onb.account.submit")}</Button>
        )}
      </div>
    </div>
  );
}
