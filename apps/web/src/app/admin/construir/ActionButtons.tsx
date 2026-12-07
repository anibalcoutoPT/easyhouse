"use client";
import { useState, useTransition } from "react";
import { useT } from "@/lib/i18n-client";
import { useToast } from "@/components/ui/Toast";
import type { ActionResult } from "./actions";

// Botões de decisão do backoffice (ECO, casos, moderação). Cada botão recebe uma server action já com os
// argumentos (action.bind(null, id, …)); a verificação de papel é feita no servidor, dentro da ação.
export interface ActionButton {
  label: string;
  className: string;
  toast: string;
  action: () => Promise<ActionResult>;
}

export function ActionButtons({ buttons }: { buttons: ActionButton[] }) {
  const t = useT();
  const toast = useToast();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="row">
      {buttons.map((b) => (
        <button key={b.label} className={b.className} type="button" disabled={pending}
          onClick={() => start(async () => {
            setError("");
            const res = await b.action();
            if (!res.ok) return setError(t(res.error as `${string}.${string}`));
            toast(b.toast);
          })}>
          {b.label}
        </button>
      ))}
      <span className="err" role="alert">{error}</span>
    </div>
  );
}
