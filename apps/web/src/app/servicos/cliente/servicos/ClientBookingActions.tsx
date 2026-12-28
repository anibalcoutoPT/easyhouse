"use client";
import { useState, useTransition } from "react";
import { clientActions, defaultScores, type BookingStatus, type ReviewScores } from "@easyhouse/shared";
import { useT } from "@/lib/i18n-client";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { releasePayment, reportProblem, submitReview, transitionBooking } from "@/app/servicos/actions";
import { useCatalog } from "@/lib/catalog-client";

// Botões de cada marcação em "Os meus serviços": Cancelar sem custo, Confirmar e libertar pagamento,
// Algo correu mal, Avaliar (sAvalForm) e Usar a garantia (reclForm).
const CRITERIA_LIST = "service_review_criteria"; // lista "Critérios de avaliação" (Serviços)

export function ClientBookingActions({ id, status, guaranteeUntil, reviewed }: {
  id: string;
  status: BookingStatus;
  guaranteeUntil: string | null;
  reviewed: boolean;
}) {
  const t = useT();
  const cat = useCatalog();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [dialog, setDialog] = useState<null | "review" | "contact" | "guarantee">(null);
  const [error, setError] = useState("");
  const [stars, setStars] = useState<ReviewScores>(() => defaultScores(cat, CRITERIA_LIST));
  const [text, setText] = useState("");
  const a = clientActions(status, guaranteeUntil);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, okMsg: string) =>
    start(async () => {
      setError("");
      const res = await fn();
      if (!res.ok) {
        setError(t((res.error ?? "services.err.generic") as `${string}.${string}`));
        return;
      }
      setDialog(null);
      setText("");
      toast(okMsg);
    });

  return (
    <>
      <div className="row">
        {a.cancel && (
          <button className="btn ghost" type="button" disabled={pending} onClick={() => run(() => transitionBooking(id, "cancelled"), t("services.toast.cancelled"))}>
            {t("services.cancelFree")}
          </button>
        )}
        {a.release && (
          <button className="btn eco" type="button" disabled={pending} onClick={() => run(() => releasePayment(id), t("services.toast.released"))}>
            {t("services.release")}
          </button>
        )}
        {a.somethingWrong && (
          <button className="btn ghost" type="button" onClick={() => setDialog("contact")}>{t("services.somethingWrong")}</button>
        )}
        {a.review && !reviewed && (
          <button className="btn" type="button" onClick={() => setDialog("review")}>{t("services.review")}</button>
        )}
        {a.guarantee && (
          <button className="btn ghost" type="button" onClick={() => setDialog("guarantee")}>{t("services.useGuarantee")}</button>
        )}
        {reviewed && <span className="bd eco">{t("services.reviewed")}</span>}
        {status === "disputed" && <span className="meta">{t("services.disputedNote")}</span>}
        {!dialog && <span className="err" role="alert">{error}</span>}
      </div>

      {dialog === "review" && (
        <Modal open onClose={() => setDialog(null)} closeLabel={t("common.close")} labelledBy={`rv-${id}`}>
          <h1 id={`rv-${id}`}>{t("services.howWasIt")}</h1>
          <div className="rate">
            {cat.keys(CRITERIA_LIST).map((c) => (
              <label key={c} style={{ display: "contents" }}>
                <span>{cat.label("service_review_criteria", c)}</span>
                <select value={stars[c] ?? 5} onChange={(e) => setStars({ ...stars, [c]: Number(e.target.value) })}>
                  {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n} aria-label={t("services.starsAria", { n })}>{"★".repeat(n)}</option>)}
                </select>
              </label>
            ))}
          </div>
          <label className="f">
            {t("services.comment")}
            <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={t("services.commentPh")} />
          </label>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn" type="button" disabled={pending}
              onClick={() => run(() => submitReview({ bookingId: id, scores: { ...defaultScores(cat, CRITERIA_LIST), ...stars }, body: text }), t("services.toast.reviewed"))}>
              {t("services.publishReview")}
            </button>
            <span className="err" role="alert">{error}</span>
          </div>
        </Modal>
      )}

      {(dialog === "contact" || dialog === "guarantee") && (
        <Modal open onClose={() => setDialog(null)} closeLabel={t("common.close")} labelledBy={`pb-${id}`}>
          <h1 id={`pb-${id}`}>{t("services.problemTitle")}</h1>
          <p className="sub">{t("services.problemSub")}</p>
          <label className="f">
            {t("services.whatHappened")}
            <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={t("services.whatHappenedPh")} />
          </label>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn" type="button" disabled={pending}
              onClick={() => run(() => reportProblem(id, dialog, text), t("services.toast.complaint"))}>
              {t("services.send")}
            </button>
            <span className="err" role="alert">{error}</span>
          </div>
        </Modal>
      )}
    </>
  );
}
