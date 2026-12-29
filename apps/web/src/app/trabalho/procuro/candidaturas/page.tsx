import Link from "next/link";
import { responseState } from "@easyhouse/shared";
import { getLocale, getT } from "@/lib/i18n";
import { getCatalog } from "@/lib/catalog";
import { myPhone, myResponses } from "@/lib/work/data";
import { payLabel, tradesTitle } from "@/components/work/offer";
import { ConfirmHired, ContactPrompt, WithdrawButton } from "@/components/work/WorkerActions";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";

// /trabalho/procuro/candidaturas — estado de cada candidatura em linguagem simples:
// Enviado · A empresa quer falar consigo (partilhar o telemóvel?) · Contactado · Contratado (confirmar) · Não avançou.
const TONE = { sent: "neutral", contactRequested: "warn", contacted: "guarantee", confirmHire: "warn", hired: "verified", notAdvanced: "neutral" } as const;

export default async function Page() {
  const [t, locale, cat, rows, phone] = await Promise.all([getT(), getLocale(), getCatalog(), myResponses(), myPhone()]);
  return (
    <>
      <h1>{t("tab.work.worker.candidaturas")}</h1>
      <p className="sub">{t("work.app.sub")}</p>
      {rows.length === 0 && (
        <EmptyState icon="inbox" level={2} title={t("work.app.none")}>
          <Button href="/trabalho/procuro/ofertas">{t("tab.work.worker.ofertas")}</Button>
        </EmptyState>
      )}
      <div className="list">
        {rows.map((r) => {
          const state = responseState(r.my_response_status!, Boolean(r.my_hired_confirmed_at));
          return (
            <div className="panel" key={r.my_response_id} data-testid="work-application" data-state={state}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <div>
                  <Link href={`/trabalho/procuro/ofertas/${r.id}`}><b>{tradesTitle(cat, t, r)}</b></Link> · {r.business_name}
                  <div className="meta">{r.concelho_name} · {payLabel(t, locale, r)}{r.my_origin === "invite" ? ` · ${t("work.app.invited")}` : ""}</div>
                </div>
                <Badge tone={TONE[state as keyof typeof TONE] ?? "neutral"}>{t(`work.app.state.${state}`)}</Badge>
              </div>
              {state === "contactRequested" && <ContactPrompt responseId={r.my_response_id!} company={r.business_name} phone={phone} />}
              {state === "confirmHire" && <ConfirmHired responseId={r.my_response_id!} />}
              {(state === "sent" || state === "contacted") && <WithdrawButton responseId={r.my_response_id!} />}
            </div>
          );
        })}
      </div>
    </>
  );
}
