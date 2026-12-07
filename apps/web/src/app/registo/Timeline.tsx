import type { AccountRequestStatus } from "@easyhouse/shared";

// Porta de regTimeline(r): Conta criada → Documentos em análise → Conta ativa (ou Pedido não aprovado).
// Recebe os textos já traduzidos para servir no servidor e no cliente.
export function Timeline({ status, created, sla, t }: {
  status: AccountRequestStatus;
  created: string;
  sla: string;
  t: (key: `reg.tl.${string}`) => string;
}) {
  const steps: [string, string, string][] = [
    [t("reg.tl.created"), created, "done"],
    [
      t("reg.tl.review"),
      status === "info" ? t("reg.tl.waiting") : status === "pending" ? sla : t("reg.tl.done"),
      status === "pending" ? "now" : status === "info" ? "wait" : "done",
    ],
    [
      status === "rejected" ? t("reg.tl.rejected") : t("reg.tl.active"),
      status === "approved" ? t("reg.tl.activeDone") : status === "rejected" ? t("reg.tl.seeReason") : t("reg.tl.notify"),
      status === "approved" ? "done" : status === "rejected" ? "bad" : "",
    ],
  ];
  return (
    <ol className="rtl">
      {steps.map(([title, detail, cls]) => (
        <li key={title} className={cls || undefined}>
          <b>{title}</b>
          <span>{detail}</span>
        </li>
      ))}
    </ol>
  );
}
