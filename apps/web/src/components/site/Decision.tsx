"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n-client";
import { useToast } from "@/components/ui/Toast";
import { decideChangeOrder } from "@/app/construir/obra-actions";

// Família: Aprovar / Recusar um trabalho a mais. Ao aprovar, a BD atualiza contrato, prazo e plano de custos.
export function ChangeOrderDecision({ id }: { id: string }) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [refusing, setRefusing] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const decide = (d: "approved" | "refused") => start(async () => {
    setError("");
    const r = await decideChangeOrder(id, d, d === "refused" ? reason : undefined);
    if (!r.ok) return setError(t(r.error as `${string}.${string}`));
    toast(t(d === "approved" ? "site.extra.approvedToast" : "site.extra.refusedToast"));
    router.refresh();
  });
  return (
    <div className="row" style={{ marginTop: 6 }}>
      {!refusing ? (
        <>
          <button className="btn eco" type="button" data-testid="co-approve" disabled={pending} onClick={() => decide("approved")}>{t("site.extra.approve")}</button>
          <button className="btn ghost" type="button" data-testid="co-refuse" disabled={pending} onClick={() => setRefusing(true)}>{t("site.extra.refuse")}</button>
        </>
      ) : (
        <>
          <input aria-label={t("site.extra.refuseReason")} placeholder={t("site.extra.refuseReason")} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
          <button className="btn" type="button" data-testid="co-refuse-confirm" disabled={pending} onClick={() => decide("refused")}>{t("site.extra.refuse")}</button>
          <button className="btn ghost" type="button" onClick={() => setRefusing(false)}>{t("common.cancel")}</button>
        </>
      )}
      <span className="err" role="alert">{error}</span>
    </div>
  );
}
