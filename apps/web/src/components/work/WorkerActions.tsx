"use client";
import { useState, useTransition } from "react";
import { useCatalog } from "@/lib/catalog-client";
import { useT } from "@/lib/i18n-client";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Form";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { answerContact, confirmHired, expressInterest, report, withdraw } from "@/app/trabalho/actions";

// Botões de quem procura trabalho: Tenho interesse, Denunciar, responder ao pedido de contacto, confirmar contratação.

function useRun() {
  const t = useT();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, ok?: string, after?: () => void) =>
    start(async () => {
      setError("");
      const res = await fn();
      if (!res.ok) return setError(t((res.error ?? "work.err.generic") as `${string}.${string}`));
      if (ok) toast(ok);
      after?.();
    });
  return { t, pending, error, run };
}

export function InterestButton({ offerId, company }: { offerId: string; company: string }) {
  const { t, pending, error, run } = useRun();
  return (
    <div>
      <Button className="wbig" disabled={pending} onClick={() => run(() => expressInterest(offerId), t("work.offer.interestSent", { company }))}>
        {t("work.offer.interest")}
      </Button>
      {error && <p className="err" role="alert">{error}</p>}
    </div>
  );
}

export function ReportButton({ targetKind, targetId }: { targetKind: "offer" | "profile" | "business"; targetId: string }) {
  const { t, pending, error, run } = useRun();
  const cat = useCatalog();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  return (
    <>
      <Button variant="ghost" icon="alert" onClick={() => setOpen(true)}>{t("work.report.button")}</Button>
      <Modal open={open} onClose={() => setOpen(false)} closeLabel={t("work.close")} labelledBy="report-title">
        <h2 id="report-title">{t("work.report.title")}</h2>
        <p className="meta">{t("work.report.sub")}</p>
        <div className="chips" role="radiogroup" aria-label={t("work.report.reason")}>
          {cat.items("report_reasons").map((r) => (
            <button key={r.key} type="button" className="chip" role="radio" aria-checked={reason === r.key}
              onClick={() => setReason(r.key)}>
              {cat.label("report_reasons", r.key)}
            </button>
          ))}
        </div>
        <Field label={t("work.report.details")}>
          <textarea value={details} maxLength={500} rows={3} onChange={(e) => setDetails(e.target.value)} />
        </Field>
        {error && <p className="err" role="alert">{error}</p>}
        <div className="row">
          <Button variant="ghost" onClick={() => setOpen(false)}>{t("work.cancel")}</Button>
          <Button disabled={!reason || pending}
            onClick={() => run(() => report({ targetKind, targetId, reason, details }), t("work.report.sent"), () => setOpen(false))}>
            {t("work.report.send")}
          </Button>
        </div>
      </Modal>
    </>
  );
}

/** "A empresa quer falar consigo": partilhar o telemóvel com a empresa? Sim / Não. */
export function ContactPrompt({ responseId, company, phone }: { responseId: string; company: string; phone: string }) {
  const { t, pending, error, run } = useRun();
  const [value, setValue] = useState(phone);
  return (
    <div className="panel tint" data-testid="contact-prompt">
      <b>{t("work.app.sharePrompt", { company })}</b>
      <Field label={t("work.app.phone")}>
        <input type="tel" value={value} autoComplete="tel" onChange={(e) => setValue(e.target.value)} />
      </Field>
      {error && <p className="err" role="alert">{error}</p>}
      <div className="row">
        <Button disabled={pending || value.trim().length < 6} onClick={() => run(() => answerContact(responseId, true, value), t("work.app.shared", { company }))}>
          {t("work.yes")}
        </Button>
        <Button variant="ghost" disabled={pending} onClick={() => run(() => answerContact(responseId, false, ""))}>{t("work.no")}</Button>
      </div>
    </div>
  );
}

export function ConfirmHired({ responseId }: { responseId: string }) {
  const { t, pending, error, run } = useRun();
  return (
    <div className="panel tint">
      <b>{t("work.app.confirmQuestion")}</b>
      {error && <p className="err" role="alert">{error}</p>}
      <div className="row">
        <Button disabled={pending} onClick={() => run(() => confirmHired(responseId), t("work.app.confirmed"))}>{t("work.app.confirmYes")}</Button>
      </div>
    </div>
  );
}

export function WithdrawButton({ responseId }: { responseId: string }) {
  const { t, pending, error, run } = useRun();
  return (
    <>
      <Button variant="bar" disabled={pending} onClick={() => run(() => withdraw(responseId), t("work.app.withdrawn"))}>{t("work.app.withdraw")}</Button>
      {error && <p className="err" role="alert">{error}</p>}
    </>
  );
}
