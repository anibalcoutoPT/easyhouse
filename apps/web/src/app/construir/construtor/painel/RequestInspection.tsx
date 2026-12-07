"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n-client";
import { useToast } from "@/components/ui/Toast";
import { requestInspection } from "@/app/construir/casa-actions";

// "Pedir vistoria: <etapa>" (pedirVist): a etapa passa a "Aguarda vistoria" e aparece nas Vistorias da fiscal.
export function RequestInspectionButton({ stageId, stageName }: { stageId: string; stageName: string }) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="row">
      <button className="btn" type="button" disabled={pending} onClick={() => start(async () => {
        const res = await requestInspection(stageId);
        if (!res.ok) return setError(t(res.error as `${string}.${string}`));
        toast(t("build.toast.inspectionRequested"));
        router.refresh();
      })}>
        {t("build.dash.requestInspection", { stage: stageName })}
      </button>
      <span className="err" role="alert">{error}</span>
    </div>
  );
}
