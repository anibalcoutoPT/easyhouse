import { useMemo, useState } from "react";
import { Image, Share, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import {
  DRIVING_LICENCES, MAX_WORK_AREAS, MAX_WORK_PHOTOS, WORK_ABOUT_MAX, YEAR_BANDS, cvCompleteness, yearBand,
  type WorkerProfile, type YearBand,
} from "@easyhouse/shared";
import { useI18n } from "@/lib/i18n";
import { useCatalog } from "@/lib/catalog";
import { useLoad } from "@/lib/live";
import { useMe } from "@/lib/session";
import { pickDocument, pickImages } from "@/lib/upload";
import { getMyWorkerProfile, placeLists, type Municipality } from "@/lib/data/work";
import {
  deleteEverything, deletePhoto, myDataJson, saveCv, setVisible, uploadPhoto, uploadSafetyCertificate,
} from "@/lib/actions/work";
import { Select } from "@/components/Select";
import { Sheet } from "@/components/Sheet";
import { DateSelect } from "@/components/work/DateSelect";
import { Button, Check, Chip, Empty, Field, H1, Loading, Note, Panel, Row, Screen, T, useToast } from "@/components/ui";

// /trabalho/procuro/cv — O meu CV (igual à web): visibilidade, ofícios e anos, zona, início, línguas, carta,
// formação de segurança (+ certificado), sobre mim, fotos, descarregar os meus dados, apagar tudo (confirmação dupla).
export default function Cv() {
  const { t } = useI18n();
  const router = useRouter();
  const { data, loading, error, reload } = useLoad(async () => {
    const [profile, places] = await Promise.all([getMyWorkerProfile(), placeLists()]);
    return { profile, ...places };
  });
  if (loading || error || !data) return <Loading error={error} onRetry={reload} />;
  if (!data.profile) {
    return (
      <Screen>
        <Empty icon="user" title={t("work.err.noProfile")}>
          <Button label={t("work.home.seek.cta")} onPress={() => router.navigate("/trabalho/comecar" as Href)} />
        </Empty>
      </Screen>
    );
  }
  return <CvEditor key={data.profile.user_id + data.profile.photos.length} profile={data.profile} districts={data.districts} municipalities={data.municipalities} onChanged={reload} />;
}

function CvEditor({ profile, districts, municipalities, onChanged }: {
  profile: WorkerProfile; districts: { code: string; name: string }[]; municipalities: Municipality[]; onChanged: () => void;
}) {
  const { t } = useI18n();
  const cat = useCatalog();
  const toast = useToast();
  const me = useMe();
  const router = useRouter();
  const firstArea = municipalities.find((m) => m.code === profile.areas[0]);
  const [trades, setTrades] = useState<Record<string, YearBand>>(Object.fromEntries(profile.trades.map((x) => [x.key, yearBand(x.years)])));
  const [district, setDistrict] = useState(profile.whole_district_id ?? firstArea?.district_code ?? "");
  const [whole, setWhole] = useState(Boolean(profile.whole_district_id));
  const [areas, setAreas] = useState<string[]>(profile.areas);
  const [availableFrom, setAvailableFrom] = useState(profile.available_from ?? "");
  const [languages, setLanguages] = useState<string[]>(profile.languages);
  const [licence, setLicence] = useState(profile.driving_licence);
  const [safety, setSafety] = useState(profile.safety_training);
  const [about, setAbout] = useState(profile.about ?? "");
  const [visible, setVis] = useState(profile.visible);
  const [del, setDel] = useState<0 | 1 | 2>(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const concelhos = useMemo(() => municipalities.filter((m) => m.district_code === district), [municipalities, district]);
  const pct = cvCompleteness({
    trades: Object.keys(trades).length, areas: areas.length, wholeDistrict: whole, availableFrom: availableFrom || null,
    languages: languages.length, safetyTraining: safety, photos: profile.photos.length, about,
  });

  const run = async (fn: () => Promise<{ ok: boolean; error?: `${string}.${string}` }>, ok?: `${string}.${string}`, reloadAfter = false) => {
    setBusy(true);
    setErr("");
    const r = await fn();
    setBusy(false);
    if (!r.ok) return setErr(t(r.error ?? "work.err.generic"));
    if (ok) toast(t(ok));
    if (reloadAfter) onChanged();
  };

  const save = () => run(() => saveCv({
    display_name: profile.display_name, available_from: availableFrom || null, languages, driving_licence: licence,
    safety_training: safety, about: about.trim() || null, visible, whole_district_id: whole ? district : null,
    areas: whole ? [] : areas, trades: Object.entries(trades).map(([key, b]) => ({ key, years: YEAR_BANDS.find((x) => x.id === b)!.years })),
  }), "work.cv.saved");

  const toggle = <V,>(list: V[], v: V) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  return (
    <Screen>
      <H1>{t("tab.work.worker.cv")}</H1>
      <T tone="mut">{t("work.cv.sub", { name: profile.display_name.split(" ")[0] ?? "" })}</T>
      <T weight="bold" size={18}>{t("work.cv.pct", { pct })}</T>

      <Panel title={t("work.cv.visibility")} tint>
        <Check label={t("work.cv.visible")} checked={visible}
          onChange={(v) => { setVis(v); void run(() => setVisible(v), v ? "work.cv.visibleOn" : "work.cv.visibleOff"); }} />
        <Note>{t("work.cv.visibleHelp")}</Note>
      </Panel>

      <Panel title={t("work.cv.trades")}>
        {cat.items("trades").map((it) => {
          const on = it.key in trades;
          return (
            <View key={it.key} style={{ gap: 6 }}>
              <Check label={cat.label("trades", it.key)} checked={on}
                onChange={() => setTrades((cur) => { const n = { ...cur }; if (on) delete n[it.key]; else n[it.key] = "1-2"; return n; })} />
              {on && (
                <Row style={{ flexWrap: "wrap" }} gap={6}>
                  {YEAR_BANDS.map((b) => <Chip key={b.id} label={t(`work.years.${b.id}`)} selected={trades[it.key] === b.id} onPress={() => setTrades((c) => ({ ...c, [it.key]: b.id }))} />)}
                </Row>
              )}
            </View>
          );
        })}
      </Panel>

      <Panel title={t("work.cv.where")}>
        <Select label={t("work.onb.where.district")} value={district} placeholder={t("work.onb.where.choose")}
          onChange={(v) => { setDistrict(v); setAreas([]); setWhole(false); }}
          options={districts.map((d) => ({ value: d.code, label: d.name }))} />
        {district ? <Check label={t("work.onb.where.whole")} checked={whole} onChange={setWhole} /> : null}
        {district && !whole ? (
          <>
            <Note>{t("work.onb.where.max", { n: areas.length, max: MAX_WORK_AREAS })}</Note>
            <Row style={{ flexWrap: "wrap" }} gap={6}>
              {concelhos.map((m) => (
                <Chip key={m.code} label={m.name} selected={areas.includes(m.code)}
                  onPress={() => (areas.includes(m.code) || areas.length < MAX_WORK_AREAS) && setAreas(toggle(areas, m.code))} />
              ))}
            </Row>
          </>
        ) : null}
        <DateSelect label={t("work.onb.when.dateLabel")} value={availableFrom} onChange={setAvailableFrom} />
      </Panel>

      <Panel title={t("work.cv.more")}>
        <T weight="semibold">{t("work.cv.languages")}</T>
        <Row style={{ flexWrap: "wrap" }} gap={6}>
          {cat.items("ui_languages").map((l) => (
            <Chip key={l.key} label={String(l.extra.native_name ?? l.key)} selected={languages.includes(l.key)} onPress={() => setLanguages(toggle(languages, l.key))} />
          ))}
        </Row>
        <Select label={t("work.cv.licence")} value={licence} onChange={setLicence}
          options={DRIVING_LICENCES.map((d) => ({ value: d, label: t(`work.licence.${d}`) }))} />
        <Check label={t("work.cv.safety")} checked={safety} onChange={setSafety} />
        {safety && (
          <Button variant="ghost" small icon="doc" label={profile.safety_training_file ? t("work.cv.certificateSent") : t("work.cv.certificate")}
            onPress={async () => {
              const p = await pickDocument();
              if (!p.ok) return p.reason === "file" && setErr(t("work.err.file"));
              await run(() => uploadSafetyCertificate(p.file), "work.cv.uploaded", true);
            }} style={{ alignSelf: "flex-start" }} />
        )}
        <Field label={t("work.cv.about", { max: WORK_ABOUT_MAX })} value={about} onChangeText={setAbout} maxLength={WORK_ABOUT_MAX} multiline />
      </Panel>

      {err ? <T tone="bad">{err}</T> : null}
      <Button label={t("work.cv.save")} busy={busy} onPress={save} />

      <Panel title={t("work.cv.photos", { n: profile.photos.length, max: MAX_WORK_PHOTOS })}>
        <Note>{t("work.cv.photosHelp")}</Note>
        <Row style={{ flexWrap: "wrap" }} gap={8}>
          {profile.photos.map((p) => (
            <View key={p.id} style={{ gap: 4 }}>
              {p.url ? <Image source={{ uri: p.url }} style={{ width: 96, height: 96, borderRadius: 8 }} accessibilityLabel={t("work.cv.photoAlt")} /> : null}
              <Button variant="ghost" small label={t("work.cv.photoDelete")} onPress={() => run(() => deletePhoto(p.id), undefined, true)} />
            </View>
          ))}
        </Row>
        {profile.photos.length < MAX_WORK_PHOTOS && (
          <Button variant="ghost" icon="camera" label={t("work.cv.photoAdd")} style={{ alignSelf: "flex-start" }}
            onPress={async () => {
              const files = await pickImages(MAX_WORK_PHOTOS - profile.photos.length);
              for (const [i, f] of files.entries()) {
                const r = await uploadPhoto(f, profile.photos.length + i);
                if (!r.ok) { setErr(t(r.error)); break; }
              }
              if (files.length) onChanged();
            }} />
        )}
      </Panel>

      <Panel title={t("work.cv.myData")}>
        <Note>{t("work.cv.myDataHelp")}</Note>
        <Row style={{ flexWrap: "wrap" }}>
          <Button variant="ghost" label={t("work.cv.download")} onPress={async () => {
            const r = await myDataJson();
            if (!r.ok) return setErr(t(r.error));
            await Share.share({ message: r.json, title: "easyhouse-trabalho.json" });
          }} />
          <Button variant="bad" label={t("work.cv.deleteAll")} onPress={() => setDel(1)} />
        </Row>
      </Panel>

      <Sheet open={del > 0} onClose={() => setDel(0)} title={del === 1 ? t("work.cv.delete1") : t("work.cv.delete2")}>
        <T>{del === 1 ? t("work.cv.delete1Body") : t("work.cv.delete2Body")}</T>
        <Row>
          <Button variant="ghost" label={t("work.cancel")} onPress={() => setDel(0)} />
          {del === 1
            ? <Button variant="bad" label={t("work.cv.deleteContinue")} onPress={() => setDel(2)} />
            : <Button variant="bad" busy={busy} label={t("work.cv.deleteConfirm")} onPress={async () => {
                setBusy(true);
                const r = await deleteEverything();
                setBusy(false);
                if (!r.ok) return setErr(t(r.error));
                toast(t("work.cv.deleted"));
                me.reload();
                router.replace("/" as Href);
              }} />}
        </Row>
      </Sheet>
    </Screen>
  );
}
