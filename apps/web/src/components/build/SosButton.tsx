"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SOS_CONTACT_BUSINESS_HOURS } from "@easyhouse/shared";
import { useT } from "@/lib/i18n-client";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { openSos } from "@/app/construir/casa-actions";

// SOS Obra (sosform → sos): cria um caso de apoio (contacto em 4 h úteis, mediação em 48 h),
// marca o alerta na carteira da mediadora e deixa a mensagem na conversa.
export function SosButton({ mediatorFirst }: { mediatorFirst: string }) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  return (
    <>
      <button className="btn" type="button" onClick={() => setOpen(true)}>{t("build.sos.button")}</button>
      {open && (
        <Modal open onClose={() => setOpen(false)} closeLabel={t("common.close")} labelledBy="sos-title">
          <h1 id="sos-title">{t("build.sos.button")}</h1>
          <p className="sub">{t("build.sos.sub", { name: mediatorFirst, h: SOS_CONTACT_BUSINESS_HOURS })}</p>
          <label className="f">
            {t("build.sos.what")}
            <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={t("build.sos.placeholder")} maxLength={4000} />
          </label>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn" type="button" disabled={pending} onClick={() => start(async () => {
              if (!text.trim()) return setError(t("build.err.sosEmpty"));
              const res = await openSos(text);
              if (!res.ok) return setError(t(res.error as `${string}.${string}`));
              setOpen(false);
              setText("");
              toast(t("build.toast.sosSent", { name: mediatorFirst, ref: res.ref }));
              router.refresh();
            })}>{t("build.sos.send")}</button>
            <span className="err" role="alert">{error}</span>
          </div>
        </Modal>
      )}
    </>
  );
}
