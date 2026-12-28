// Casa Garantida: checklist das vistorias, prazos e receita da plataforma.
// Os movimentos da caução ao aprovar uma etapa estão em fees.ts (stageApprovalMovements).

export const INSPECTION_VISIT_BUSINESS_DAYS = 3;
export const SOS_CONTACT_BUSINESS_HOURS = 4;
export const SOS_MEDIATION_HOURS = 48;

/** Receita da plataforma numa lista de movimentos (soma das taxas). */
export function platformRevenue(movements: readonly { type: string; amount_cents: number }[]) {
  const sum = (types: readonly string[]) =>
    movements.filter((m) => types.includes(m.type)).reduce((a, m) => a + Number(m.amount_cents), 0);
  const mediation = sum(["fee_mediation_award", "fee_mediation_handover"]);
  const success = sum(["fee_success"]);
  return { mediationCents: mediation, successCents: success, totalCents: mediation + success };
}
