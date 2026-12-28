"use client";
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { budgetRanges } from "@easyhouse/shared";
import { useLocale, useT } from "@/lib/i18n-client";
import type { BuilderProfile } from "@/lib/build/data";
import { budgetLabel, fdate, num, solutionLabel, solutionsLabel, typologyLabel } from "@/lib/build/labels";
import { BuilderBadges, BuilderCard, BuilderStars } from "@/components/build/bits";
import { DistrictMap } from "@/components/build/DistrictMap";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { askMediatorOpinion, recordBuilderView, requestQuote } from "@/app/construir/actions";
import { useCatalog } from "@/lib/catalog-client";

type Sort = "reliability" | "rating" | "price" | "availability";
const SORTS: Record<Sort, (a: BuilderProfile, b: BuilderProfile) => number> = {
  reliability: (a, b) => b.reliability_score - a.reliability_score,
  rating: (a, b) => b.rating - a.rating,
  price: (a, b) => a.price_min_m2_cents - b.price_min_m2_cents,
  availability: (a, b) => (a.next_start_date ?? "9999").localeCompare(b.next_start_date ?? "9999"),
};

export function BuildersView({ builders, districts, solutions, canRequest, mediatorFirst, initial }: {
  builders: BuilderProfile[];
  districts: string[];
  solutions: string[];
  canRequest: boolean;
  mediatorFirst: string;
  initial: { dist: string; sol: string; eco: boolean };
}) {
  const t = useT();
  const cat = useCatalog();
  const locale = useLocale();
  const toast = useToast();
  const router = useRouter();
  const [dist, setDist] = useState(initial.dist);
  const [sol, setSol] = useState(initial.sol);
  const [eco, setEco] = useState(initial.eco);
  const [sort, setSort] = useState<Sort>("reliability");
  const [cmp, setCmp] = useState<string[]>([]);
  const [open, setOpen] = useState<{ id: string; view: "profile" | "request" } | null>(null);
  const [pending, start] = useTransition();

  // Base do mapa: solução e ECO aplicados, distrito não (mapSVG).
  const base = useMemo(() => builders.filter((b) => (sol === "all" || b.solutions.includes(sol)) && (!eco || b.is_eco)), [builders, sol, eco]);
  const list = useMemo(() => base.filter((b) => dist === "all" || b.district === dist).sort(SORTS[sort]), [base, dist, sort]);
  const counts = useMemo(() => Object.fromEntries(districts.map((d) => [d, base.filter((b) => b.district === d).length])), [base, districts]);
  const compared = cmp.map((id) => builders.find((b) => b.id === id)).filter((b): b is BuilderProfile => !!b);
  const current = open ? builders.find((b) => b.id === open.id) : undefined;

  const openProfile = (id: string) => {
    setOpen({ id, view: "profile" });
    void recordBuilderView(id);
  };

  return (
    <>
      <h1>{t("build.explore.title")}</h1>
      <p className="sub">{t("build.explore.sub", { name: mediatorFirst })}</p>
      <div className="filters">
        <label className="f">
          {t("build.district")}
          <select value={dist} onChange={(e) => setDist(e.target.value)}>
            <option value="all">{t("build.allDistricts")}</option>
            {districts.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </label>
        <label className="f">
          {t("build.solution")}
          <select value={sol} onChange={(e) => setSol(e.target.value)}>
            <option value="all">{t("build.allSolutions")}</option>
            {solutions.map((s) => <option key={s} value={s}>{solutionLabel(cat, s)}</option>)}
          </select>
        </label>
        <label className="f">
          {t("build.sort")}
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            {(Object.keys(SORTS) as Sort[]).map((k) => <option key={k} value={k}>{t(`build.sort.${k}`)}</option>)}
          </select>
        </label>
        <label className="tog"><input type="checkbox" checked={eco} onChange={(e) => setEco(e.target.checked)} /> {t("build.onlyEco")}</label>
        <span className="meta" style={{ marginLeft: "auto" }} aria-live="polite">
          {t(list.length === 1 ? "build.count.one" : "build.count.other", { n: list.length })}
        </span>
      </div>

      {compared.length > 1 && (
        <div className="panel">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <h2>{t("build.compare.title")}</h2>
            <button className="btn ghost" type="button" onClick={() => setCmp([])}>{t("build.compare.clear")}</button>
          </div>
          <div className="scroll">
            <table>
              <thead>
                <tr><th scope="col"><span className="sr-only">{t("build.compare.criterion")}</span></th>{compared.map((b) => <th scope="col" key={b.id}>{b.trading_name}</th>)}</tr>
              </thead>
              <tbody>
                {([
                  ["build.rating", (b: BuilderProfile) => <><BuilderStars rating={b.rating} locale={locale} t={t} /> ({b.reviews_count})</>],
                  ["build.priceM2", (b: BuilderProfile) => t("build.rangeEur", { min: num(b.price_min_m2_cents, locale), max: num(b.price_max_m2_cents, locale) })],
                  ["build.nextStart", (b: BuilderProfile) => fdate(b.next_start_date)],
                  ["build.reliabilityLabel", (b: BuilderProfile) => `${b.reliability_score}/100`],
                  ["build.ongoingWorks", (b: BuilderProfile) => b.ongoing_works],
                  ["build.solutions", (b: BuilderProfile) => solutionsLabel(cat, b.solutions)],
                ] as const).map(([label, fn]) => (
                  <tr key={label}><th scope="row">{t(label)}</th>{compared.map((b) => <td key={b.id}>{fn(b)}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
          {canRequest && (
            <button className="btn ghost" type="button" style={{ marginTop: 10 }} disabled={pending}
              onClick={() => start(async () => {
                const res = await askMediatorOpinion(cmp);
                toast(res.ok ? t("build.toast.opinionAsked", { name: mediatorFirst }) : t(res.error as `${string}.${string}`));
              })}>
              {t("build.compare.ask", { name: mediatorFirst })}
            </button>
          )}
        </div>
      )}

      <div className="ex">
        <div>
          <div className="grid">
            {list.length ? list.map((b) => (
              <BuilderCard key={b.id} b={b} t={t} cat={cat} locale={locale}>
                <div className="row">
                  <button className="btn" type="button" onClick={() => openProfile(b.id)}>{t("build.viewProfile")}</button>
                  <label className="tog" style={{ fontSize: 14 }}>
                    <input type="checkbox" checked={cmp.includes(b.id)}
                      onChange={(e) => setCmp(e.target.checked ? [...cmp, b.id].slice(-4) : cmp.filter((x) => x !== b.id))} />
                    {" "}{t("build.compare.toggle")}
                  </label>
                </div>
              </BuilderCard>
            )) : <p className="meta">{t("build.noneFound")}</p>}
          </div>
          <div className="panel" style={{ marginTop: 16 }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div>
                <h2 style={{ margin: 0 }}>{t("build.areBuilder")}</h2>
                <span className="meta">{t("build.areBuilderSub")}</span>
              </div>
              <Link className="btn ghost" href="/registo">{t("build.registerCompany")}</Link>
            </div>
          </div>
        </div>
        <DistrictMap counts={counts} selected={dist} onSelect={setDist} />
      </div>

      {current && open?.view === "profile" && (
        <Modal open onClose={() => setOpen(null)} closeLabel={t("common.close")} labelledBy="bp-title">
          <h1 id="bp-title">{current.trading_name}</h1>
          <p className="meta">
            {t("build.profile.meta", {
              place: `${current.municipality}, ${current.district}`,
              team: current.team_size,
              hour: num(current.hourly_rate_cents, locale),
            })}
          </p>
          <BuilderBadges b={current} t={t} />
          <div className="kv" style={{ margin: "14px 0" }}>
            <div>{t("build.rating")}<b>{current.rating ? <BuilderStars rating={current.rating} locale={locale} t={t} /> : "–"} ({current.reviews_count})</b></div>
            <div>{t("build.reliabilityLabel")}<b>{current.reliability_score}/100</b></div>
            <div>{t("build.nextStart")}<b>{fdate(current.next_start_date)}</b></div>
          </div>
          <h2>{t("build.portfolio")}</h2>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">{t("build.portfolio.work")}</th>
                  <th scope="col">{t("build.solution")}</th>
                  <th scope="col" className="n">{t("build.portfolio.finalPrice")}</th>
                  <th scope="col" className="n">{t("build.portfolio.months")}</th>
                  <th scope="col">{t("build.portfolio.class")}</th>
                </tr>
              </thead>
              <tbody>
                {current.portfolio.map((w) => (
                  <tr key={w.id}>
                    <td>{t("build.portfolio.workLabel", { typology: typologyLabel(cat, w.typology), area: w.area_m2, year: w.year })}</td>
                    <td>{solutionLabel(cat, w.solution)}</td>
                    <td className="n">{num(w.final_price_m2_cents, locale)} €</td>
                    <td className="n">{w.planned_months} / {w.actual_months} {t("build.months")}</td>
                    <td>{w.energy_class}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h2 style={{ marginTop: 16 }}>{t("build.reviews")}</h2>
          {current.reviews.length ? current.reviews.map((r) => {
            const n = Math.round(Number(r.stars));
            return (
              <p key={r.id}>
                <span className="stars" aria-label={t("build.starsAria", { n })}>{"★".repeat(n)}</span>{" "}
                <b>{r.author_label ?? t("build.verifiedFamily")}</b>{r.body ? `: ${r.body}` : ""}
                {r.reply && <><br /><span className="meta">{t("build.reply")}: {r.reply}</span></>}
              </p>
            );
          }) : <p className="meta">{t("build.noReviewsYet")}</p>}
          <div className="row" style={{ marginTop: 12 }}>
            {canRequest && <button className="btn" type="button" onClick={() => setOpen({ id: current.id, view: "request" })}>{t("build.requestQuote")}</button>}
            <button className="btn ghost" type="button" onClick={() => setOpen(null)}>{t("common.close")}</button>
          </div>
        </Modal>
      )}

      {current && open?.view === "request" && (
        <RequestForm
          builder={current}
          mediatorFirst={mediatorFirst}
          onClose={() => setOpen(null)}
          onSent={(ref) => {
            setOpen(null);
            toast(t("build.toast.requestSent", { ref, name: mediatorFirst }));
            router.push("/construir/familia/orcamentos");
          }}
        />
      )}
    </>
  );
}

/** pedidoForm(b): o quê, área, solução, orçamento total. */
function RequestForm({ builder, mediatorFirst, onClose, onSent }: {
  builder: BuilderProfile; mediatorFirst: string; onClose: () => void; onSent: (ref: string) => void;
}) {
  const t = useT();
  const cat = useCatalog();
  const locale = useLocale();
  const [typology, setTypology] = useState(cat.keys("typologies").includes("t2") ? "t2" : (cat.keys("typologies")[0] ?? ""));
  const [area, setArea] = useState("110");
  const [solution, setSolution] = useState(builder.solutions[0] ?? "");
  const ranges = budgetRanges(cat);
  const [budget, setBudget] = useState((ranges[1] ?? ranges[0])?.key ?? "");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <Modal open onClose={onClose} closeLabel={t("common.close")} labelledBy="rq-title">
      <h1 id="rq-title">{t("build.requestQuote")}</h1>
      <p className="sub">{t("build.request.sub", { builder: builder.trading_name, name: mediatorFirst })}</p>
      <div className="row" style={{ alignItems: "end" }}>
        <label className="f">
          {t("build.request.what")}
          <select value={typology} onChange={(e) => setTypology(e.target.value)}>
            {cat.keys("typologies").map((k) => <option key={k} value={k}>{typologyLabel(cat, k)}</option>)}
          </select>
        </label>
        <label className="f">
          {t("build.request.area")}
          <input type="number" min={20} max={400} value={area} onChange={(e) => setArea(e.target.value)} />
        </label>
        <label className="f">
          {t("build.solution")}
          <select value={solution} onChange={(e) => setSolution(e.target.value)}>
            {builder.solutions.map((s) => <option key={s} value={s}>{solutionLabel(cat, s)}</option>)}
          </select>
        </label>
        <label className="f">
          {t("build.request.budget")}
          <select value={budget} onChange={(e) => setBudget(e.target.value)}>
            {ranges.map((r) => <option key={r.key} value={r.key}>{budgetLabel(t, locale, r.min, r.max)}</option>)}
          </select>
        </label>
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn" type="button" disabled={pending}
          onClick={() => start(async () => {
            const n = Number(area);
            if (!(n >= 20 && n <= 400)) return setError(t("build.err.area"));
            const res = await requestQuote({ builderId: builder.id, typology, areaM2: n, solution, budget });
            if (!res.ok) return setError(t(res.error as `${string}.${string}`));
            onSent(res.ref);
          })}>
          {t("build.request.send")}
        </button>
        <button className="btn ghost" type="button" onClick={onClose}>{t("common.cancel")}</button>
        <span className="err" role="alert">{error}</span>
      </div>
    </Modal>
  );
}
