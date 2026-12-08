"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n-client";
import { useToast } from "@/components/ui/Toast";

// Botões do Plano: falam com POST /api/obra/plano (o servidor verifica o papel e o plano).
// Stripe: abre o Checkout ou o Customer Portal. Simulado: muda o estado e recarrega.
type Action = "start" | "manage" | "cancel" | "fail" | "pay";

export function PlanButtons({ actions }: { actions: { action: Action; label: string; ghost?: boolean; testId?: string }[] }) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const run = (action: Action) => start(async () => {
    setError("");
    const r = await fetch("/api/obra/plano", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
    const body = (await r.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!r.ok) return setError(t((body.error as `${string}.${string}`) ?? "plan.err.generic"));
    if (body.url) {
      window.location.href = body.url;
      return;
    }
    toast(t(`plan.toast.${action}`));
    router.refresh();
  });
  return (
    <div className="row">
      {actions.map((a) => (
        <button key={a.action} type="button" className={a.ghost ? "btn ghost" : "btn"} disabled={pending} data-testid={a.testId} onClick={() => run(a.action)}>
          {a.label}
        </button>
      ))}
      <span className="err" role="alert">{error}</span>
    </div>
  );
}
