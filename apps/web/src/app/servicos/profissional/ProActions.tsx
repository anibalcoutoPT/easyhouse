"use client";
import { useState, useTransition } from "react";
import type { BookingStatus } from "@easyhouse/shared";
import { useT } from "@/lib/i18n-client";
import { useToast } from "@/components/ui/Toast";
import { sendProposal, transitionBooking } from "@/app/servicos/actions";

// Ações do profissional (bstate e pProp do protótipo).
const TOAST: Partial<Record<BookingStatus, string>> = {
  confirmed: "services.toast.accepted",
  on_the_way: "services.toast.onTheWay",
  done: "services.toast.done",
  cancelled: "services.toast.refused",
};
const LABEL: Partial<Record<BookingStatus, string>> = {
  confirmed: "services.accept",
  cancelled: "services.refuse",
  on_the_way: "services.onMyWay",
  done: "services.jobDone",
};

/** Um ou mais botões de mudança de estado. */
export function TransitionButtons({ id, to }: { id: string; to: { status: BookingStatus; variant: "btn" | "btn eco" | "btn ghost" }[] }) {
  const t = useT();
  const toast = useToast();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="row">
      {to.map(({ status, variant }) => (
        <button key={status} className={variant} type="button" disabled={pending}
          onClick={() => start(async () => {
            setError("");
            const res = await transitionBooking(id, status);
            if (!res.ok) setError(t(res.error as `${string}.${string}`));
            else toast(t(TOAST[status] as `${string}.${string}`));
          })}>
          {t(LABEL[status] as `${string}.${string}`)}
        </button>
      ))}
      <span className="err" role="alert">{error}</span>
    </div>
  );
}

/** Enviar proposta a um pedido de orçamento: valor, prazo, o que inclui. */
export function ProposalForm({ requestId }: { requestId: string }) {
  const t = useT();
  const toast = useToast();
  const [amount, setAmount] = useState("");
  const [duration, setDuration] = useState("");
  const [includes, setIncludes] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="row" style={{ alignItems: "end" }}>
      <label className="f">
        {t("services.amountEur")}
        <input type="number" min="1" step="1" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="690" />
      </label>
      <label className="f">
        {t("services.duration")}
        <input type="text" value={duration} onChange={(e) => setDuration(e.target.value)} placeholder={t("services.durationPh")} />
      </label>
      <label className="f" style={{ flex: "1 1 220px" }}>
        {t("services.includes")}
        <input type="text" value={includes} onChange={(e) => setIncludes(e.target.value)} placeholder={t("services.includesPh")} />
      </label>
      <button className="btn" type="button" disabled={pending}
        onClick={() => start(async () => {
          setError("");
          const res = await sendProposal({ requestId, amountEur: Number(amount), duration, includes });
          if (!res.ok) setError(t(res.error as `${string}.${string}`));
          else toast(t("services.toast.proposalSent"));
        })}>
        {t("services.sendProposal")}
      </button>
      <span className="err" role="alert">{error}</span>
    </div>
  );
}
