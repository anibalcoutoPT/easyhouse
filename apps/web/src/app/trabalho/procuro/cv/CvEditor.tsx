"use client";
import { useMemo, useRef, useState, useTransition } from "react";
import { DRIVING_LICENCES, MAX_WORK_AREAS, MAX_WORK_PHOTOS, WORK_ABOUT_MAX, YEAR_BANDS, cvCompleteness, yearBand, type YearBand } from "@easyhouse/shared";
import { useCatalog } from "@/lib/catalog-client";
import { useT } from "@/lib/i18n-client";
import { Button } from "@/components/ui/Button";
import { Field, Panel, Toggle } from "@/components/ui/Form";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import type { WorkerProfile } from "@/lib/work/data";
import { deleteEverything, deletePhoto, saveCv, setVisible, uploadPhoto, uploadSafetyCertificate } from "../../actions";

// O meu CV: ver e editar tudo, "Empresas verificadas podem encontrar-me", descarregar os meus dados, apagar tudo.
export function CvEditor({ profile, districts, municipalities }: {
  profile: WorkerProfile;
  districts: { code: string; name: string }[];
  municipalities: { code: string; district_code: string; name: string }[];
}) {
  const t = useT();
  const cat = useCatalog();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const firstArea = municipalities.find((m) => m.code === profile.areas[0]);
  const [trades, setTrades] = useState<Record<string, YearBand>>(
    Object.fromEntries(profile.trades.map((x) => [x.key, yearBand(x.years)])));
  const [district, setDistrict] = useState(profile.whole_district_id ?? firstArea?.district_code ?? "");
  const [whole, setWhole] = useState(Boolean(profile.whole_district_id));
  const [areas, setAreas] = useState<string[]>(profile.areas);
  const [availableFrom, setAvailableFrom] = useState(profile.available_from ?? "");
  const [languages, setLanguages] = useState<string[]>(profile.languages);
  const [licence, setLicence] = useState(profile.driving_licence);
  const [safety, setSafety] = useState(profile.safety_training);
  const [about, setAbout] = useState(profile.about ?? "");
  const [visible, setVisibleState] = useState(profile.visible);
  const [del, setDel] = useState<0 | 1 | 2>(0);
  const photoRef = useRef<HTMLInputElement>(null);
  const certRef = useRef<HTMLInputElement>(null);

  const concelhos = useMemo(() => municipalities.filter((m) => m.district_code === district), [municipalities, district]);
  const pct = cvCompleteness({
    trades: Object.keys(trades).length, areas: areas.length, wholeDistrict: whole, availableFrom: availableFrom || null,
    languages: languages.length, safetyTraining: safety, photos: profile.photos.length, about,
  });

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, ok?: string) =>
    start(async () => {
      setError("");
      const res = await fn();
      if (!res.ok) return setError(t((res.error ?? "work.err.generic") as `${string}.${string}`));
      if (ok) toast(ok);
    });

  const save = () =>
    run(() => saveCv({
      display_name: profile.display_name,
      available_from: availableFrom || null,
      languages,
      driving_licence: licence,
      safety_training: safety,
      about: about.trim() || null,
      visible,
      whole_district_id: whole ? district : null,
      areas: whole ? [] : areas,
      trades: Object.entries(trades).map(([key, band]) => ({ key, years: YEAR_BANDS.find((b) => b.id === band)?.years ?? 1 })),
    }), t("work.cv.saved"));

  const upload = (ref: React.RefObject<HTMLInputElement | null>, kind: "photo" | "certificate") => {
    const f = ref.current?.files?.[0];
    if (!f) return;
    const fd = new FormData();
    fd.set(kind, f);
    run(() => (kind === "photo" ? uploadPhoto(fd) : uploadSafetyCertificate(fd)), t("work.cv.uploaded"));
    if (ref.current) ref.current.value = "";
  };

  return (
    <>
      <div className="wpct" data-testid="cv-pct">
        <b>{t("work.cv.pct", { pct })}</b>
        <span className="bar" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
      </div>

      <Panel title={t("work.cv.visibility")}>
        <Toggle label={t("work.cv.visible")} checked={visible}
          onChange={(e) => { const v = e.target.checked; setVisibleState(v); run(() => setVisible(v), v ? t("work.cv.visibleOn") : t("work.cv.visibleOff")); }} />
        <p className="meta">{t("work.cv.visibleHelp")}</p>
      </Panel>

      <Panel title={t("work.cv.trades")}>
        <div className="wgrid">
          {cat.items("trades").map((it) => {
            const on = it.key in trades;
            return (
              <div key={it.key} className={on ? "wbox on" : "wbox"}>
                <label className="wcheck">
                  <input type="checkbox" checked={on} onChange={() => setTrades((cur) => {
                    const n = { ...cur };
                    if (on) delete n[it.key]; else n[it.key] = "1-2";
                    return n;
                  })} />
                  <b>{cat.label("trades", it.key)}</b>
                </label>
                {on && (
                  <div className="wbands" role="group" aria-label={t("work.onb.trades.years", { trade: cat.label("trades", it.key) })}>
                    {YEAR_BANDS.map((b) => (
                      <button key={b.id} type="button" className="chip" aria-pressed={trades[it.key] === b.id}
                        onClick={() => setTrades((cur) => ({ ...cur, [it.key]: b.id }))}>{t(`work.years.${b.id}`)}</button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Panel>

      <Panel title={t("work.cv.where")}>
        <Field label={t("work.onb.where.district")}>
          <select value={district} onChange={(e) => { setDistrict(e.target.value); setAreas([]); }}>
            <option value="">{t("work.onb.where.choose")}</option>
            {districts.map((d) => <option key={d.code} value={d.code}>{d.name}</option>)}
          </select>
        </Field>
        <label className="wcheck big">
          <input type="checkbox" checked={whole} onChange={(e) => setWhole(e.target.checked)} />
          <b>{t("work.onb.where.whole")}</b>
        </label>
        {!whole && (
          <>
            <p className="meta">{t("work.onb.where.max", { n: areas.length, max: MAX_WORK_AREAS })}</p>
            <div className="wgrid small">
              {concelhos.map((m) => (
                <label key={m.code} className={areas.includes(m.code) ? "wbox on" : "wbox"}>
                  <span className="wcheck">
                    <input type="checkbox" checked={areas.includes(m.code)} disabled={!areas.includes(m.code) && areas.length >= MAX_WORK_AREAS}
                      onChange={() => setAreas((cur) => (cur.includes(m.code) ? cur.filter((c) => c !== m.code) : [...cur, m.code]))} />
                    {m.name}
                  </span>
                </label>
              ))}
            </div>
          </>
        )}
      </Panel>

      <Panel title={t("work.cv.more")}>
        <Field label={t("work.onb.when.dateLabel")}>
          <input type="date" value={availableFrom} onChange={(e) => setAvailableFrom(e.target.value)} />
        </Field>
        <fieldset className="wfs">
          <legend>{t("work.cv.languages")}</legend>
          <div className="chips">
            {cat.items("ui_languages").map((l) => (
              <button key={l.key} type="button" className="chip" lang={l.key} aria-pressed={languages.includes(l.key)}
                onClick={() => setLanguages((cur) => (cur.includes(l.key) ? cur.filter((x) => x !== l.key) : [...cur, l.key]))}>
                {String(l.extra.native_name ?? l.key)}
              </button>
            ))}
          </div>
        </fieldset>
        <Field label={t("work.cv.licence")}>
          <select value={licence} onChange={(e) => setLicence(e.target.value as typeof licence)}>
            {DRIVING_LICENCES.map((d) => <option key={d} value={d}>{t(`work.licence.${d}`)}</option>)}
          </select>
        </Field>
        <Toggle label={t("work.cv.safety")} checked={safety} onChange={(e) => setSafety(e.target.checked)} />
        <div className="row">
          <input ref={certRef} type="file" accept="application/pdf,image/*" aria-label={t("work.cv.certificate")} onChange={() => upload(certRef, "certificate")} />
          {profile.safety_training_file && <span className="meta">{t("work.cv.certificateSent")}</span>}
        </div>
        <Field label={t("work.cv.about", { max: WORK_ABOUT_MAX })}>
          <textarea value={about} maxLength={WORK_ABOUT_MAX} rows={3} onChange={(e) => setAbout(e.target.value)} />
        </Field>
      </Panel>

      {error && <p className="err" role="alert">{error}</p>}
      <div className="row">
        <Button onClick={save} disabled={pending || Object.keys(trades).length === 0 || (!whole && areas.length === 0)}>{t("work.cv.save")}</Button>
      </div>

      <Panel title={t("work.cv.photos", { n: profile.photos.length, max: MAX_WORK_PHOTOS })}>
        <p className="meta">{t("work.cv.photosHelp")}</p>
        <div className="wphotos">
          {profile.photos.map((p) => (
            <figure key={p.id}>
              {/* eslint-disable-next-line @next/next/no-img-element -- URL assinado do Storage privado */}
              {p.url && <img src={p.url} alt={t("work.cv.photoAlt")} />}
              <Button variant="bar" onClick={() => run(() => deletePhoto(p.id))}>{t("work.cv.photoDelete")}</Button>
            </figure>
          ))}
        </div>
        {profile.photos.length < MAX_WORK_PHOTOS && (
          <input ref={photoRef} type="file" accept="image/*" aria-label={t("work.cv.photoAdd")} onChange={() => upload(photoRef, "photo")} />
        )}
      </Panel>

      <Panel title={t("work.cv.myData")}>
        <p className="meta">{t("work.cv.myDataHelp")}</p>
        <div className="row">
          <Button variant="ghost" href="/api/trabalho/dados" prefetch={false}>{t("work.cv.download")}</Button>
          <Button variant="ghost" onClick={() => setDel(1)}>{t("work.cv.deleteAll")}</Button>
        </div>
      </Panel>

      <Modal open={del > 0} onClose={() => setDel(0)} closeLabel={t("work.close")} labelledBy="del-title">
        <h2 id="del-title">{del === 1 ? t("work.cv.delete1") : t("work.cv.delete2")}</h2>
        <p className="meta">{del === 1 ? t("work.cv.delete1Body") : t("work.cv.delete2Body")}</p>
        <div className="row">
          <Button variant="ghost" onClick={() => setDel(0)}>{t("work.cancel")}</Button>
          {del === 1 ? (
            <Button onClick={() => setDel(2)}>{t("work.cv.deleteContinue")}</Button>
          ) : (
            <Button disabled={pending} onClick={() => run(() => deleteEverything("delete"))}>{t("work.cv.deleteConfirm")}</Button>
          )}
        </div>
      </Modal>
    </>
  );
}
