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
