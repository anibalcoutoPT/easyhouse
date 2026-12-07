"use client";
import { useActionState, useRef } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Form";
import { Note } from "@/components/ui/Note";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/lib/i18n-client";
import { uploadDocument, type UploadState } from "../actions";

// Envio de um documento no ecrã de estado (o que falta, ou o que a equipa pediu).
export function UploadDocForm({ label, options }: { label: string; options: { value: string; label: string }[] }) {
  const t = useT();
  const toast = useToast();
  const form = useRef<HTMLFormElement>(null);
  // O aviso é dado logo na resposta: depois de um pedido de informação, o pedido volta a "em análise"
  // e este formulário deixa de aparecer, por isso não pode esperar por um efeito.
  const [state, action, pending] = useActionState<UploadState, FormData>(async (prev, fd) => {
    const res = await uploadDocument(prev, fd);
    if (res.ok) {
      toast(t("status.uploaded"));
      form.current?.reset();
    }
    return res;
  }, {});

  return (
    <form ref={form} action={action} className="rgrid" style={{ alignItems: "end" }}>
      {options.length > 1 ? (
        <Field label={t("status.docType")}>
          <select name="doc">
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Field>
      ) : (
        <input type="hidden" name="doc" value={options[0]?.value ?? "other"} />
      )}
      <Field label={label}>
        <input name="file" type="file" required accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" />
      </Field>
      <div className="row">
        <Button type="submit" disabled={pending}>
          {t("status.upload")}
        </Button>
      </div>
      {state.error && <Note tone="error">{t(state.error === "file" ? "reg.err.file" : "status.error")}</Note>}
    </form>
  );
}
