"use client";
import { useState, useTransition } from "react";
import { useT } from "@/lib/i18n-client";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { acceptQuote, reviewWithMediator, submitBuilderReview } from "@/app/construir/actions";
import { useCatalog } from "@/lib/catalog-client";
import { defaultScores, type ReviewScores } from "@easyhouse/shared";

// Botões de quoteView: Rever com a Helena, Aceitar, Análise rápida do assistente; depois de aceite,
// Avaliar o construtor (avalForm).
const CRITERIA_LIST = "builder_review_criteria"; // lista "Critérios de avaliação do construtor"

export function QuoteActions({ requestId, status, reviewed, analysis, mediatorFirst }: {
  requestId: string;
  status: "sent" | "quoted" | "accepted" | "declined";
  reviewed: boolean;
  analysis: string[] | null;
  mediatorFirst: string;
}) {
  const t = useT();
  const cat = useCatalog();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [stars, setStars] = useState<ReviewScores>(() => defaultScores(cat, CRITERIA_LIST));
  const [body, setBody] = useState("");
  const [error, setError] = useState("");

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, okMsg: string, after?: () => void) =>
    start(async () => {
      setError("");
      const res = await fn();
      if (!res.ok) return setError(t((res.error ?? "build.err.generic") as `${string}.${string}`));
      after?.();
      toast(okMsg);
    });

  return (
    <>
      {status === "quoted" && (
        <div className="row">
          <button className="btn" type="button" disabled={pending}
            onClick={() => run(() => reviewWithMediator(requestId), t("build.toast.sentToMediator", { name: mediatorFirst }))}>
            {t("build.quotes.reviewWith", { name: mediatorFirst })}
          </button>
          <button className="btn ghost" type="button" disabled={pending}
            onClick={() => run(() => acceptQuote(requestId), t("build.toast.accepted"))}>
            {t("build.quotes.accept")}
          </button>
          {analysis && (
            <button className="btn ghost" type="button" aria-expanded={showAnalysis} onClick={() => setShowAnalysis((v) => !v)}>
              {t("build.quotes.analyse")}
            </button>
          )}
        </div>
      )}
      {showAnalysis && analysis && (
        <div className="analysis" role="region" aria-label={t("build.quotes.analyse")} data-testid="analysis">
          {analysis.map((line, i) => <p key={i} style={{ margin: i ? "6px 0 0" : 0 }}>{i > 0 && i < analysis.length - 1 ? "• " : ""}{line}</p>)}
        </div>
      )}
      {status === "accepted" && !reviewed && (
        <button className="btn" type="button" onClick={() => setReviewOpen(true)}>{t("build.quotes.reviewBuilder")}</button>
      )}
      {reviewed && <span className="bd eco">{t("build.quotes.reviewPublished")}</span>}
      {!reviewOpen && <span className="err" role="alert">{error}</span>}

      {reviewOpen && (
        <Modal open onClose={() => setReviewOpen(false)} closeLabel={t("common.close")} labelledBy={`brv-${requestId}`}>
          <h1 id={`brv-${requestId}`}>{t("build.quotes.reviewBuilder")}</h1>
          <div className="rate">
            {cat.keys(CRITERIA_LIST).map((c) => (
              <label key={c} style={{ display: "contents" }}>
                <span>{cat.label("builder_review_criteria", c)}</span>
                <select value={stars[c] ?? 5} onChange={(e) => setStars({ ...stars, [c]: Number(e.target.value) })}>
                  {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n} aria-label={t("build.starsAria", { n })}>{"★".repeat(n)}</option>)}
                </select>
              </label>
            ))}
          </div>
          <label className="f">
            {t("build.comment")}
            <textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder={t("build.commentPh")} />
          </label>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn" type="button" disabled={pending}
              onClick={() => run(() => submitBuilderReview({ requestId, scores: { ...defaultScores(cat, CRITERIA_LIST), ...stars }, body }), t("build.toast.reviewed"), () => setReviewOpen(false))}>
              {t("build.publish")}
            </button>
            <span className="err" role="alert">{error}</span>
          </div>
        </Modal>
      )}
    </>
  );
}
