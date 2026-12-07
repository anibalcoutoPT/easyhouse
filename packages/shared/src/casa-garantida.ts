// Casa Garantida: checklist das vistorias, prazos e receita da plataforma.
// Os movimentos da caução ao aprovar uma etapa estão em fees.ts (stageApprovalMovements).

/** Pontos da checklist de cada etapa (CHECK do protótipo), por ordem (1–7). Textos em build.check.<etapa>.<ponto>. */
export const STAGE_CHECKLIST: Record<number, readonly string[]> = {
  1: ["licence_posted", "site_fenced", "works_insurance"],
  2: ["setting_out", "foundations_level", "concrete_tests"],
  3: ["structure_complete", "stability_project", "connections"],
  4: ["roof_waterproof", "walls_closed", "continuous_insulation", "windows_sealed"],
  5: ["electrical_tested", "water_pressure", "heat_pump_pv"],
  6: ["finishes_applied", "kitchen_bathrooms", "snag_list"],
  7: ["defects_fixed", "energy_certificate", "use_licence"],
};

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
