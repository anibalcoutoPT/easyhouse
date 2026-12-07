"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n-client";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/Toast";
import { attachDocument } from "@/app/construir/actions";

// "Carregar um documento": o ficheiro vai direto para o Storage privado (pasta da família, o RLS do
// Storage confirma) e a ação regista-o como "Enviado" para a mediadora validar.
const MAX_BYTES = 20 * 1024 * 1024;

export function UploadForm({ familyId, types }: { familyId: string; types: string[] }) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const file = useRef<HTMLInputElement>(null);
  const [type, setType] = useState(types[0] ?? "other");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const upload = () => start(async () => {
    setError("");
    const f = file.current?.files?.[0];
    if (!f) return setError(t("build.err.chooseFile"));
    if (f.size > MAX_BYTES) return setError(t("build.err.fileTooBig"));
    const safe = f.name.normalize("NFD").replace(/[^\w.-]+/g, "_").slice(-80);
    const key = `${familyId}/${crypto.randomUUID()}-${safe}`;
    const { error: upErr } = await createClient().storage.from("documentos-familia").upload(key, f, { contentType: f.type });
    if (upErr) return setError(t("build.err.upload"));
    const res = await attachDocument({ typeKey: type, fileKey: key, fileName: f.name.slice(0, 200) });
    if (!res.ok) return setError(t(res.error as `${string}.${string}`));
    if (file.current) file.current.value = "";
    toast(t("build.toast.docSent"));
    router.refresh();
  });

  return (
    <div className="panel" style={{ marginTop: 16 }}>
      <h2>{t("build.docs.upload")}</h2>
      <div className="row" style={{ alignItems: "end" }}>
        <label className="f">
          {t("build.docs.type")}
          <select value={type} onChange={(e) => setType(e.target.value)}>
            {types.map((k) => <option key={k} value={k}>{t(`build.docType.${k}`)}</option>)}
          </select>
        </label>
        <label className="f">
          {t("build.docs.file")}
          <input ref={file} type="file" accept="application/pdf,image/jpeg,image/png,image/webp,image/heic" />
        </label>
        <button className="btn" type="button" disabled={pending} onClick={upload}>{t("build.docs.send")}</button>
      </div>
      <span className="err" role="alert">{error}</span>
      <p className="note">{t("build.docs.note")}</p>
    </div>
  );
}
