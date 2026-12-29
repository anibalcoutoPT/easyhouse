import { useState } from "react";
import { Image, Pressable, View } from "react-native";
import { INSPECTION_VISIT_BUSINESS_DAYS, stageAmount } from "@easyhouse/shared";
import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { useColors } from "@/lib/theme";
import { listPendingInspections } from "@/lib/data/casa";
import { eur, fdate } from "@/lib/data/build-labels";
import { approveStage, requestCorrections } from "@/lib/actions/build";
import { pickImages, takePhoto, uniqueName, uploadFile, EXT, type PickedFile } from "@/lib/upload";
import { Button, Check, Field, H1, H2, Loading, Note, Panel, Row, Screen, T, useToast } from "@/components/ui";
import { useCatalog } from "@/lib/catalog";

// /construir/fiscal/vistorias — V.casa_fiscal_vistorias: por etapa, checklist, parecer e fotos tiradas com a
// câmara (ou da galeria). As fotos vão para o Storage privado "vistorias/<obra>/<vistoria>/…" (só a fiscal
// atribuída, enquanto a vistoria está aberta); depois a BD aprova (etapa paga, caução, mensagem automática)
// ou pede correções.
const MAX_PHOTOS = 20;

export default function Inspections() {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const { data, loading, error, reload, refresh, refreshing } = useLoad(listPendingInspections);
  if (loading || error || !data) return <Loading error={error} onRetry={reload} />;
  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <H1>{t("build.insp.title")}</H1>
      <T tone="mut">{t("build.insp.sub", { days: INSPECTION_VISIT_BUSINESS_DAYS, h: 24 })}</T>
      {data.length ? data.map((i) => (
        <InspectionForm
          key={i.id}
          inspectionId={i.id}
          projectId={i.project.id}
          ord={i.stage.ord}
          items={i.checklist_keys}
          stageName={cat.label("cg_stages", i.stage.name_key)}
          meta={`${i.project.title} · ${i.project.municipality}, ${i.project.district} · ${i.project.builder} · ${t("build.insp.visitBy", { date: fdate(i.visit_due_at) })}`}
          release={eur(stageAmount(i.project.contract_value_cents, i.stage.pct), locale)}
          onDone={reload}
        />
      )) : <Note>{t("build.insp.none")}</Note>}
    </Screen>
  );
}

function InspectionForm({ inspectionId, projectId, ord, stageName, meta, release, items, onDone }: {
  inspectionId: string; projectId: string; ord: number; stageName: string; meta: string; release: string; items: string[]; onDone: () => void;
}) {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const c = useColors();
  const toast = useToast();
  const [checks, setChecks] = useState<boolean[]>(() => items.map(() => false));
  const [text, setText] = useState(() => t("build.insp.defaultAssessment"));
  const [photos, setPhotos] = useState<PickedFile[]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const addPhotos = (more: PickedFile[]) => {
    const next = [...photos, ...more];
    if (next.length > MAX_PHOTOS) return setErr(t("build.err.photos", { n: MAX_PHOTOS }));
    setErr("");
    setPhotos(next);
  };

  const shoot = async () => {
    const res = await takePhoto();
    if (res.ok) return addPhotos([res.file]);
    if (res.reason === "permission") setErr(t("mobile.upload.permission"));
    else if (res.reason === "file") setErr(t("mobile.upload.badImage"));
  };

  const uploadAll = async (): Promise<string[] | null> => {
    const keys: string[] = [];
    for (const f of photos) {
      const key = `${projectId}/${inspectionId}/${uniqueName(EXT[f.mimeType] ?? "jpg")}`;
      if (await uploadFile("vistorias", key, f)) return null;
      keys.push(key);
    }
    return keys;
  };

  const decide = async (approve: boolean) => {
    setErr("");
    if (approve && !checks.every(Boolean)) return setErr(t("build.err.checklist"));
    if (!text.trim()) return setErr(t("build.err.assessment"));
    setBusy(true);
    const keys = await uploadAll();
    if (!keys) {
      setBusy(false);
      return setErr(t("build.err.upload"));
    }
    const input = { inspectionId, checklist: checks, assessment: text, photos: keys };
    if (approve) {
      const res = await approveStage(input);
      setBusy(false);
      if (!res.ok) return setErr(t(res.error));
      toast(t("build.toast.stageApproved", { amount: eur(res.releasedCents, locale) }));
    } else {
      const res = await requestCorrections(input);
      setBusy(false);
      if (!res.ok) return setErr(t(res.error));
      toast(t("build.toast.correctionsRequested"));
    }
    onDone();
  };

  return (
    <Panel>
      <H2>{t("build.insp.stageTitle", { n: ord, stage: stageName })}</H2>
      <Note>{meta}</Note>
      <T>{t("build.insp.release")} <T weight="bold">{release}</T></T>
      <View>
        {items.map((k, i) => (
          <Check key={k} label={cat.label("cg_inspection_points", k)} checked={checks[i] ?? false}
            onChange={(v) => setChecks((cs) => cs.map((x, j) => (j === i ? v : x)))} />
        ))}
      </View>
      <Field label={t("build.insp.assessment")} value={text} onChangeText={setText} multiline maxLength={4000} />

      <T weight="semibold" size={14}>{t("build.insp.photos")}</T>
      <Row>
        <Button small icon="camera" label={t("mobile.upload.photo")} onPress={shoot} />
        <Button small variant="ghost" icon="folder" label={t("mobile.upload.pick")}
          onPress={() => pickImages(MAX_PHOTOS - photos.length).then(addPhotos)} />
      </Row>
      {photos.length > 0 && (
        <Row gap={6} style={{ flexWrap: "wrap" }}>
          {photos.map((p, i) => (
            <Pressable key={`${p.uri}-${i}`} onPress={() => setPhotos(photos.filter((_, j) => j !== i))}
              accessibilityRole="button" accessibilityLabel={`${t("mobile.upload.remove")} ${i + 1}`}>
              <Image source={{ uri: p.uri }} style={{ width: 72, height: 72, borderRadius: 8, borderWidth: 1, borderColor: c.line }} accessibilityIgnoresInvertColors />
            </Pressable>
          ))}
        </Row>
      )}

      {err ? <T tone="bad">{err}</T> : null}
      <Row>
        <Button variant="eco" busy={busy} label={t("build.insp.approve")} onPress={() => decide(true)} />
        <Button variant="ghost" disabled={busy} label={t("build.insp.corrections")} onPress={() => decide(false)} />
      </Row>
    </Panel>
  );
}
