// Modelo de negócio (valores por defeito; em produção vêm da tabela `settings`).
// Todos os valores monetários em cêntimos.

export interface FeeSettings {
  servicesCommissionPct: number; // pago pelo profissional
  servicesClientFeePct: number; // taxa de serviço paga pelo cliente
  buildMediationFeePct: number; // pago pela família (50% adjudicação, 50% entrega)
  buildSuccessFeePct: number; // pago pelo construtor, por etapa paga
}

export const DEFAULT_FEES: FeeSettings = {
  servicesCommissionPct: 12,
  servicesClientFeePct: 3,
  buildMediationFeePct: 2,
  buildSuccessFeePct: 1.5,
};

const pct = (cents: number, p: number) => Math.round((cents * p) / 100);

/** Divide o pagamento de uma marcação de Serviços. */
export function splitServicePayment(priceCents: number, fees: FeeSettings = DEFAULT_FEES) {
  const clientFee = pct(priceCents, fees.servicesClientFeePct);
  const commission = pct(priceCents, fees.servicesCommissionPct);
  return {
    clientPays: priceCents + clientFee,
    platformFee: clientFee + commission, // usar como application_fee_amount no Stripe
    professionalReceives: priceCents - commission,
  };
}

/** Taxas da plataforma numa etapa da Casa Garantida. */
export function stageFees(stageAmountCents: number, fees: FeeSettings = DEFAULT_FEES) {
  return {
    successFee: pct(stageAmountCents, fees.buildSuccessFeePct),
    builderReceives: stageAmountCents - pct(stageAmountCents, fees.buildSuccessFeePct),
  };
}

/** Taxa de mediação da família: metade na adjudicação, metade na entrega. */
export function mediationFee(contractValueCents: number, fees: FeeSettings = DEFAULT_FEES) {
  const total = pct(contractValueCents, fees.buildMediationFeePct);
  const atAward = Math.round(total / 2);
  return { total, atAward, atHandover: total - atAward };
}

// Casa Garantida: a BD faz o mesmo cálculo em approve_stage (supabase/migrations/…_casa_garantida.sql);
// os testes dos dois lados (node:test e pgTAP) usam os mesmos números.
export type EscrowType = "deposit" | "release" | "fee_success" | "fee_mediation_award" | "fee_mediation_handover";
export const PLATFORM_FEE_TYPES: readonly EscrowType[] = ["fee_success", "fee_mediation_award", "fee_mediation_handover"];

/** Valor de uma etapa (pct do contrato), arredondado ao cêntimo. */
export const stageAmount = (contractCents: number, pct: number) => Math.round((contractCents * pct) / 100);

/**
 * Movimentos da caução quando a fiscal aprova a etapa `ord`: libertação ao construtor (menos a taxa de sucesso),
 * taxa de sucesso, metade da mediação na etapa 1 e a outra metade na 7, depósito da etapa seguinte.
 */
export function stageApprovalMovements(
  contractCents: number,
  stages: readonly { ord: number; pct: number }[],
  ord: number,
  fees: Pick<FeeSettings, "buildMediationFeePct" | "buildSuccessFeePct"> = DEFAULT_FEES,
): { type: EscrowType; amountCents: number; ord: number }[] {
  const stage = stages.find((s) => s.ord === ord);
  if (!stage) return [];
  const all = { ...DEFAULT_FEES, ...fees };
  const amount = stageAmount(contractCents, stage.pct);
  const { successFee, builderReceives } = stageFees(amount, all);
  const med = mediationFee(contractCents, all);
  const next = stages.find((s) => s.ord === ord + 1);
  return [
    { type: "release" as const, amountCents: builderReceives, ord },
    { type: "fee_success" as const, amountCents: successFee, ord },
    { type: "fee_mediation_award" as const, amountCents: ord === 1 ? med.atAward : 0, ord },
    { type: "fee_mediation_handover" as const, amountCents: ord === 7 ? med.atHandover : 0, ord },
    { type: "deposit" as const, amountCents: next ? stageAmount(contractCents, next.pct) : 0, ord: ord + 1 },
  ].filter((m) => m.amountCents > 0);
}
