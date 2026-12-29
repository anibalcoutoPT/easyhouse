"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useT } from "@/lib/i18n-client";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/Toast";
import { eur } from "@/lib/build/labels";
import { approveStage, requestCorrections } from "@/app/construir/casa-actions";
import { useCatalog } from "@/lib/catalog-client";

// Vistoria de uma etapa: checklist (CHECK do protótipo), parecer e fotos da visita. As fotos vão para o
// Storage privado "vistorias/<obra>/<vistoria>/…" (só a fiscal atribuída, enquanto a vistoria está aberta);
// depois a BD aprova (etapa paga, caução, mensagem automática) ou pede correções.
const MAX_PHOTOS = 20;
const MAX_BYTES = 10 * 1024 * 1024;

export function InspectionForm({ inspectionId, projectId, ord, stageName, meta, release, items }: {
  inspectionId: string; projectId: string; ord: number; stageName: string; meta: string; release: string;
  /** Pontos de vistoria copiados para esta vistoria (inspections.checklist_keys). */
  items: string[];
}) {
  const t = useT();
  const cat = useCatalog();
  const locale = useLocale();
  const toast = useToast();
  const router = useRouter();
  const [checks, setChecks] = useState<boolean[]>(() => items.map(() => false));
  const [text, setText] = useState(() => t("build.insp.defaultAssessment"));
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  // Pré-visualizações derivadas das fotos escolhidas; os object URLs são libertados quando mudam ou ao sair.
  const previews = useMemo(() => files.slice(0, 6).map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const uploadPhotos = async (): Promise<string[] | null> => {
    const supabase = createClient();
    const keys: string[] = [];
    for (const f of files) {
      const safe = f.name.normalize("NFD").replace(/[^\w.-]+/g, "_").slice(-80);
      const key = `${projectId}/${inspectionId}/${crypto.randomUUID()}-${safe}`;
      const { error: upErr } = await supabase.storage.from("vistorias").upload(key, f, { contentType: f.type });
      if (upErr) return null;
      keys.push(key);
    }
    return keys;
  };

  const decide = (approve: boolean) => start(async () => {
    setError("");
    if (approve && !checks.every(Boolean)) return setError(t("build.err.checklist"));
    if (!text.trim()) return setError(t("build.err.assessment"));
    const photos = await uploadPhotos();
    if (!photos) return setError(t("build.err.upload"));
    const input = { inspectionId, checklist: checks, assessment: text, photos };
    if (approve) {
      const res = await approveStage(input);
      if (!res.ok) return setError(t(res.error as `${string}.${string}`));
      toast(t("build.toast.stageApproved", { amount: eur(res.releasedCents, locale) }));
    } else {
      const res = await requestCorrections(input);
      if (!res.ok) return setError(t(res.error as `${string}.${string}`));
      toast(t("build.toast.correctionsRequested"));
    }
    router.refresh();
  });

  return (
    <div className="two">
      <div className="panel">
        <h2>{t("build.insp.stageTitle", { n: ord, stage: stageName })}</h2>
        <p className="meta">{meta}<br />{t("build.insp.release")} <b>{release}</b></p>
        <div className="cl">
          {items.map((k, i) => (
            <label key={k}>
              <input type="checkbox" className="vchk" checked={checks[i] ?? false}
                onChange={(e) => setChecks((c) => c.map((v, j) => (j === i ? e.target.checked : v)))} />
              <span>{cat.label("cg_inspection_points", k)}</span>
            </label>
          ))}
        </div>
        <label className="f">
          {t("build.insp.assessment")}
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={4000} />
        </label>
        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn eco" type="button" disabled={pending} onClick={() => decide(true)}>{t("build.insp.approve")}</button>
          <button className="btn ghost" type="button" disabled={pending} onClick={() => decide(false)}>{t("build.insp.corrections")}</button>
          <span className="err" role="alert">{error}</span>
        </div>
      </div>
      <div className="panel">
        <h2>{t("build.insp.photos")}</h2>
        <input type="file" accept="image/jpeg,image/png,image/webp,image/heic" multiple aria-label={t("build.insp.photosAria")}
          onChange={(e) => {
            const list = [...(e.target.files ?? [])];
            if (list.length > MAX_PHOTOS || list.some((f) => f.size > MAX_BYTES)) {
              e.target.value = "";
              return setError(t("build.err.photos", { n: MAX_PHOTOS }));
            }
            setError("");
            setFiles(list);
          }} />
        <div className="vprev">
          {/* Pré-visualização local (blob:), antes de enviar: next/image não se aplica. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {previews.map((u) => <img key={u} src={u} alt="" />)}
        </div>
      </div>
    </div>
  );
}
