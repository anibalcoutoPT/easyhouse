// Backoffice (V.*_admin_registos, V.serv_admin_*, V.serv_admin_receita, V.casa_admin_acessos do protótipo).
// Textos em packages/i18n: admin.reject.<motivo>, admin.verify.<ponto>, admin.rev.*.
import type { FeeSettings } from "./fees";
import type { Area, Role } from "./access";

/** Motivos de recusa de uma conta (regRecForm). */
export const REJECT_REASONS = ["invalid_documents", "licence_invalid", "no_tax_activity", "no_insurance", "builder_link"] as const;
export type RejectReason = (typeof REJECT_REASONS)[number];

/** Pontos da Verificação de profissionais (V.serv_admin_profs). */
export const PRO_VERIFY_CHECKLIST = ["identity", "tax_activity", "liability_insurance", "certification"] as const;

/** Papéis que se podem atribuir em cada área (AREAROLES). */
export const AREA_ROLES: Record<Area, readonly Role[]> = {
  build: ["family", "mediator", "builder", "inspector", "admin"],
  services: ["client", "professional", "admin"],
};

/** Hipóteses mensais da Receita Serviços (settings.services_revenue). */
export interface ServicesRevenueHypotheses {
  paidJobsPerMonth: number;
  avgTicketCents: number;
  proSubscribers: number;
  casaTranquilaSubscribers: number;
}

export const DEFAULT_SERVICES_REVENUE: ServicesRevenueHypotheses = {
  paidJobsPerMonth: 1800,
  avgTicketCents: 9500,
  proSubscribers: 38,
  casaTranquilaSubscribers: 210,
};

export interface PlanPrices {
  proMonthlyCents: number;
  casaTranquilaMonthlyCents: number;
}

/** Receita mensal no cenário (igual ao protótipo): comissão e taxa sobre o valor transacionado + duas subscrições. */
export function servicesRevenue(h: ServicesRevenueHypotheses, fees: Pick<FeeSettings, "servicesCommissionPct" | "servicesClientFeePct">, plans: PlanPrices) {
  const gmvCents = h.paidJobsPerMonth * h.avgTicketCents;
  const commissionCents = Math.round((gmvCents * fees.servicesCommissionPct) / 100);
  const clientFeeCents = Math.round((gmvCents * fees.servicesClientFeePct) / 100);
  const proCents = h.proSubscribers * plans.proMonthlyCents;
  const casaTranquilaCents = h.casaTranquilaSubscribers * plans.casaTranquilaMonthlyCents;
  const monthCents = commissionCents + clientFeeCents + proCents + casaTranquilaCents;
  return { gmvCents, commissionCents, clientFeeCents, proCents, casaTranquilaCents, monthCents, yearCents: monthCents * 12 };
}

/** Valida as hipóteses vindas de um formulário (inteiros, não negativos, limites razoáveis). */
export function parseServicesRevenue(input: Record<string, unknown>): ServicesRevenueHypotheses | null {
  const n = (v: unknown, max: number) => {
    const x = Number(v);
    return Number.isInteger(x) && x >= 0 && x <= max ? x : null;
  };
  const out = {
    paidJobsPerMonth: n(input.paidJobsPerMonth, 10_000_000),
    avgTicketCents: n(input.avgTicketCents, 100_000_000),
    proSubscribers: n(input.proSubscribers, 10_000_000),
    casaTranquilaSubscribers: n(input.casaTranquilaSubscribers, 10_000_000),
  };
  return Object.values(out).every((v) => v !== null) ? (out as ServicesRevenueHypotheses) : null;
}
