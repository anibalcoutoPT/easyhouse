"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n-client";
import { useToast } from "@/components/ui/Toast";
import { scheduleMaintenance } from "@/app/servicos/actions";

/** Marcar agora (manutMarcar): o lembrete fica "Marcado" e abre Procurar já filtrado pela profissão. */
export function ScheduleButton({ id, category, title }: { id: string; category: string; title: string }) {
  const t = useT();
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  return (
    <button className="btn" type="button" disabled={pending}
      onClick={() => start(async () => {
        const res = await scheduleMaintenance(id);
        if (!res.ok) {
          toast(t(res.error as `${string}.${string}`));
          return;
        }
        toast(t("services.toast.chooseFor", { title }));
        router.push(`/servicos/cliente/procurar?cat=${encodeURIComponent(category)}`);
      })}>
      {t("services.bookNow")}
    </button>
  );
}
