"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { eligibleSupports, finishFactors, simulateHouse, type BuildSolution, type SimulatorSettings } from "@easyhouse/shared";
import { useLocale, useT } from "@/lib/i18n-client";
import { eur, solutionLabel } from "@/lib/build/labels";
import { useCatalog } from "@/lib/catalog-client";

export function SimulatorView({ solutions, settings: base, ecoByDistrict }: {
  solutions: BuildSolution[];
  settings: SimulatorSettings;
  ecoByDistrict: Record<string, number>;
}) {
  const t = useT();
  const cat = useCatalog();
  const locale = useLocale();
  // Fatores regionais vêm de settings (distrito sem fator = 1); fatores de acabamento vêm da lista "Acabamentos".
  const settings = useMemo(() => ({ ...base, finishes: { ...base.finishes, ...finishFactors(cat) } }), [base, cat]);
  const districts = cat.districts();
  const finishes = cat.keys("finishes");
  const [area, setArea] = useState("120");
  const [district, setDistrict] = useState(districts.includes("Leiria") ? "Leiria" : districts[0] ?? "");
  const [solution, setSolution] = useState(solutions.some((s) => s.key === "lsf") ? "lsf" : solutions[0]?.key ?? "");
  const [finish, setFinish] = useState<string>(finishes.includes("medium") ? "medium" : finishes[0] ?? "");
  const [upTo35, setUpTo35] = useState(true);
  const [firstHome, setFirstHome] = useState(true);
  const [withCredit, setWithCredit] = useState(true);

  // Área fora de 40–400 m² fica no limite mais próximo (o campo mostra o que a pessoa escreveu).
  const areaM2 = Math.min(400, Math.max(40, Number(area) || 40));
  const input = { areaM2, district, finish };
  const all = useMemo(
    () => solutions.map((s) => [s.key, simulateHouse(input, s, settings)] as const),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [solutions, settings, areaM2, district, finish],
  );
  const r = all.find(([k]) => k === solution)?.[1];
  const max = Math.max(...all.map(([, v]) => v.midCents));
  const supports = eligibleSupports({ upTo35, firstHome, withCredit });
  const nEco = ecoByDistrict[district] ?? 0;

  return (
    <>
      <h1>{t("build.sim.title")}</h1>
      <p className="sub">{t("build.sim.sub")}</p>
      <div className="two">
        <div className="panel">
          <div className="row" style={{ alignItems: "end" }}>
            <label className="f">
              {t("build.sim.area")}
              <input type="number" min={40} max={400} value={area} onChange={(e) => setArea(e.target.value)} />
            </label>
            <label className="f">
              {t("build.district")}
              <select value={district} onChange={(e) => setDistrict(e.target.value)}>
                {districts.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </label>
            <label className="f">
              {t("build.solution")}
              <select value={solution} onChange={(e) => setSolution(e.target.value)}>
                {solutions.map((s) => <option key={s.key} value={s.key}>{solutionLabel(cat, s.key)}</option>)}
              </select>
            </label>
            <label className="f">
              {t("build.sim.finish")}
              <select value={finish} onChange={(e) => setFinish(e.target.value)}>
                {finishes.map((f) => <option key={f} value={f}>{cat.label("finishes", f)}</option>)}
              </select>
            </label>
          </div>

          <h2 style={{ marginTop: 18 }}>{t("build.sim.supportsTitle")}</h2>
          <div className="row" style={{ alignItems: "end" }}>
            <label className="f">
              {t("build.sim.age")}
              <select value={upTo35 ? "upTo35" : "over"} onChange={(e) => setUpTo35(e.target.value === "upTo35")}>
                <option value="upTo35">{t("build.sim.ageUpTo35")}</option>
                <option value="over">{t("build.sim.ageOver35")}</option>
              </select>
            </label>
            <label className="f">
              {t("build.sim.firstHome")}
              <select value={firstHome ? "yes" : "no"} onChange={(e) => setFirstHome(e.target.value === "yes")}>
                <option value="yes">{t("build.yes")}</option>
                <option value="no">{t("build.no")}</option>
              </select>
            </label>
            <label className="f">
              {t("build.sim.credit")}
              <select value={withCredit ? "yes" : "no"} onChange={(e) => setWithCredit(e.target.value === "yes")}>
                <option value="yes">{t("build.yes")}</option>
                <option value="no">{t("build.no")}</option>
              </select>
            </label>
          </div>
          <div className="list" style={{ marginTop: 12 }} data-testid="supports">
            {supports.map((k) => (
              <div key={k} className="item">
                <div className="tx">
                  <b>{t(`build.support.${k}`)}</b>
                  <div className="meta">{t(`build.support.${k}.body`, { district })} {t("build.support.confirm")}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="panel">
          <div className="meta">{solutionLabel(cat, solution)}, {areaM2} m², {district}</div>
          {r && (
            <>
              <div className="big" data-testid="sim-range">{t("build.sim.range", { lo: eur(r.lowCents, locale), hi: eur(r.highCents, locale) })}</div>
              <div className="kv" style={{ marginTop: 14 }}>
                <div>{t("build.sim.duration")}<b>{t("build.sim.months", { n: r.months })}</b></div>
                <div>{t("build.sim.class")}<b>{r.energyClass}</b></div>
                <div>{t("build.sim.energy")}<b>{eur(r.energyYearCents, locale)}</b></div>
              </div>
            </>
          )}
          <h3 style={{ marginTop: 18 }}>{t("build.sim.allSolutions")}</h3>
          <div className="bars">
            {all.map(([k, v]) => (
              <div key={k} className={k === solution ? "bar on" : "bar"}>
                <span>{solutionLabel(cat, k)}</span>
                <i style={{ width: `${((v.midCents / max) * 100).toFixed(1)}%` }} aria-hidden="true" />
                <em>{eur(Math.round(v.midCents / 100_000) * 100_000, locale)}</em>
              </div>
            ))}
          </div>
          <div className="row" style={{ marginTop: 16 }}>
            <span className="bd eco">{t(nEco === 1 ? "build.sim.ecoCount.one" : "build.sim.ecoCount.other", { n: nEco })}</span>
            <Link className="btn" href={`/construir/familia/construtores?dist=${encodeURIComponent(district)}&eco=1`}>{t("build.sim.seeBuilders")}</Link>
          </div>
          <p className="note" style={{ marginTop: 12 }}>{t("build.sim.note")}</p>
        </div>
      </div>
    </>
  );
}
