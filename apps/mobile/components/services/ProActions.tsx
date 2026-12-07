import { useState } from "react";
import { View } from "react-native";
import type { BookingStatus } from "@easyhouse/shared";
import { useI18n } from "@/lib/i18n";
import { sendProposal, transitionBooking } from "@/lib/actions/services";
import { Button, Field, Row, T, useToast } from "@/components/ui";

// Ações do profissional (bstate e pProp do protótipo), como apps/web/src/app/servicos/profissional/ProActions.tsx.
const TOAST: Partial<Record<BookingStatus, `${string}.${string}`>> = {
  confirmed: "services.toast.accepted",
  on_the_way: "services.toast.onTheWay",
  done: "services.toast.done",
  cancelled: "services.toast.refused",
};
const LABEL: Partial<Record<BookingStatus, `${string}.${string}`>> = {
  confirmed: "services.accept",
  cancelled: "services.refuse",
  on_the_way: "services.onMyWay",
  done: "services.jobDone",
};

/** Um ou mais botões de mudança de estado (Aceitar / Recusar / Estou a caminho / Trabalho concluído). */
export function TransitionButtons({ id, to, onDone }: {
  id: string;
  to: { status: BookingStatus; variant: "primary" | "eco" | "ghost" }[];
  onDone: () => void;
}) {
  const { t } = useI18n();
  const toast = useToast();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<BookingStatus | null>(null);
  return (
    <View style={{ gap: 6 }}>
      <Row>
        {to.map(({ status, variant }) => (
          <Button key={status} small variant={variant} busy={busy === status} disabled={busy !== null} label={t(LABEL[status]!)}
            onPress={async () => {
              setErr("");
              setBusy(status);
              const res = await transitionBooking(id, status);
              setBusy(null);
              if (!res.ok) return setErr(t(res.error));
              toast(t(TOAST[status]!));
              onDone();
            }} />
        ))}
      </Row>
      {err ? <T tone="bad">{err}</T> : null}
    </View>
  );
}

/** Enviar proposta a um pedido de orçamento: valor, prazo, o que inclui. */
export function ProposalForm({ requestId, onDone }: { requestId: string; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [amount, setAmount] = useState("");
  const [duration, setDuration] = useState("");
  const [includes, setIncludes] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      <Field label={t("services.amountEur")} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="690" />
      <Field label={t("services.duration")} value={duration} onChangeText={setDuration} placeholder={t("services.durationPh")} />
      <Field label={t("services.includes")} value={includes} onChangeText={setIncludes} placeholder={t("services.includesPh")} />
      {err ? <T tone="bad">{err}</T> : null}
      <Button label={t("services.sendProposal")} busy={busy} style={{ alignSelf: "flex-start" }}
        onPress={async () => {
          setErr("");
          setBusy(true);
          const res = await sendProposal({ requestId, amountEur: Number(amount.replace(",", ".")), duration, includes });
          setBusy(false);
          if (!res.ok) return setErr(t(res.error));
          toast(t("services.toast.proposalSent"));
          onDone();
        }} />
    </View>
  );
}
