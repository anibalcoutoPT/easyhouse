"use client";
import { useTransition, useState } from "react";
import { useT } from "@/lib/i18n-client";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { invite, joinCrew, requestContact, setOfferStatus, setOutcome } from "@/app/trabalho/recrutar/actions";

type Res = { ok: boolean; error?: string };

function useRun() {
  const t = useT();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const run = (fn: () => Promise<Res>, ok: `${string}.${string}`) =>
    start(async () => {
      setError("");
      const r = await fn();
      if (!r.ok) return setError(t((r.error ?? "work.err.generic") as `${string}.${string}`));
      toast(t(ok));
    });
  return { t, pending, error, run };
}

/** Ações numa resposta: Quero falar → (contacto) → Contratado / Não avançou → Juntar à equipa da obra. */
export function ResponseActions({ responseId, status, hiredConfirmed, inCrew, canJoinCrew }: {
  responseId: string; status: string; hiredConfirmed: boolean; inCrew: boolean; canJoinCrew: boolean;
}) {
  const { t, pending, error, run } = useRun();
  return (
    <div className="row">
      {status === "new" && <Button onClick={() => run(() => requestContact(responseId), "work.biz.contactRequested")} disabled={pending}>{t("work.biz.wantToTalk")}</Button>}
      {status === "contact_requested" && <span className="meta">{t("work.biz.waitingWorker")}</span>}
      {status === "contact_shared" && (
        <>
          <Button onClick={() => run(() => setOutcome(responseId, "hired"), "work.biz.markedHired")} disabled={pending}>{t("work.biz.hired")}</Button>
          <Button variant="ghost" onClick={() => run(() => setOutcome(responseId, "not_selected"), "work.biz.markedNotSelected")} disabled={pending}>{t("work.app.state.notAdvanced")}</Button>
        </>
      )}
      {status === "hired" && !hiredConfirmed && <span className="meta">{t("work.biz.waitingConfirm")}</span>}
      {status === "hired" && hiredConfirmed && (inCrew
        ? <span className="meta">{t("work.biz.inCrew")}</span>
        : canJoinCrew && <Button variant="eco" onClick={() => run(() => joinCrew(responseId), "work.biz.joinedCrew")} disabled={pending}>{t("work.biz.joinCrew")}</Button>)}
      {status === "not_selected" && <span className="meta">{t("work.app.state.notAdvanced")}</span>}
      {(status === "new" || status === "contact_requested") && (
        <Button variant="ghost" onClick={() => run(() => setOutcome(responseId, "not_selected"), "work.biz.markedNotSelected")} disabled={pending}>{t("work.app.state.notAdvanced")}</Button>
      )}
      {error && <p className="err" role="alert">{error}</p>}
    </div>
  );
}

export function InviteButton({ offerId, workerId, disabled }: { offerId: string; workerId: string; disabled?: boolean }) {
  const { t, pending, error, run } = useRun();
  return (
    <div className="row">
      <Button onClick={() => run(() => invite(offerId, workerId), "work.biz.invitedToast")} disabled={pending || disabled}>{t("work.biz.invite")}</Button>
      {error && <p className="err" role="alert">{error}</p>}
    </div>
  );
}

export function OfferStatusButtons({ offerId, status }: { offerId: string; status: string }) {
  const { t, pending, error, run } = useRun();
  return (
    <div className="row">
      {status === "published" && <Button variant="ghost" onClick={() => run(() => setOfferStatus(offerId, "paused"), "work.biz.paused")} disabled={pending}>{t("work.biz.pause")}</Button>}
      {status === "paused" && <Button variant="ghost" onClick={() => run(() => setOfferStatus(offerId, "published"), "work.biz.republished")} disabled={pending}>{t("work.biz.republish")}</Button>}
      {(status === "published" || status === "paused" || status === "pending_review") && <Button variant="ghost" onClick={() => run(() => setOfferStatus(offerId, "closed"), "work.biz.closedToast")} disabled={pending}>{t("work.biz.close")}</Button>}
      {error && <p className="err" role="alert">{error}</p>}
    </div>
  );
}
