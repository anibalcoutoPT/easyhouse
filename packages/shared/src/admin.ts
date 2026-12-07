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

// ---------------------------------------------------------------------------
// Backoffice de Construir (V.casa_admin_*). Textos: admin.build.*, admin.buildRevenue.*.
// ---------------------------------------------------------------------------

/** Pontos da Verificação de construtores (V.casa_admin_verificacao); iguais a verify_builder na BD. */
export const BUILDER_VERIFY_CHECKLIST = ["impic_licence", "liability_insurance", "nif_matches", "verification_call"] as const;
export type BuilderVerifyCheck = (typeof BUILDER_VERIFY_CHECKLIST)[number];

/** Validação ECO: Atribuir ECO | Atribuir ECO+ | Rejeitar (ecoOk/ecoNo). */
export const ECO_DECISIONS = ["eco", "eco_plus", "reject"] as const;
export type EcoDecision = (typeof ECO_DECISIONS)[number];

/** Moderação: Manter | Remover avaliação. */
export const REPORT_DECISIONS = ["keep", "remove"] as const;
export type ReportDecision = (typeof REPORT_DECISIONS)[number];

/** Prazos do backoffice de Construir. */
export const BUILD_SLA = {
  builderVerificationBusinessDays: 3,
  ecoValidationBusinessDays: 5,
  reviewReportHours: 48,
} as const;

/** Soma dias úteis (segunda a sexta; feriados não contam como exceção no MVP). */
export function addBusinessDays(from: Date, days: number): Date {
  const d = new Date(from.getTime());
  let left = days;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    const dow = d.getUTCDay();
    if (dow !== 0 && dow !== 6) left--;
  }
  return d;
}

export interface SlaState {
  dueAt: Date;
  overdue: boolean;
  /** Horas que faltam (arredondadas para baixo); negativo quando já passou. */
  hoursLeft: number;
}

/** Estado de um prazo: em dias úteis ou em horas a contar de `from`. */
export function slaState(from: Date | string, sla: { businessDays: number } | { hours: number }, now = new Date()): SlaState {
  const start = typeof from === "string" ? new Date(from) : from;
  const dueAt = "businessDays" in sla ? addBusinessDays(start, sla.businessDays) : new Date(start.getTime() + sla.hours * 3_600_000);
  const hoursLeft = Math.floor((dueAt.getTime() - now.getTime()) / 3_600_000);
  return { dueAt, overdue: dueAt.getTime() < now.getTime(), hoursLeft };
}

/** Hipóteses do cenário anual da Receita Construir (settings.build_revenue). */
export interface BuildRevenueHypotheses {
  worksPerYear: number;
  avgWorkValueCents: number;
  mediators: number;
}

export const DEFAULT_BUILD_REVENUE: BuildRevenueHypotheses = {
  worksPerYear: 120,
  avgWorkValueCents: 15_000_000,
  mediators: 4,
};

/**
 * Cenário anual (igual a V.casa_admin_receita): mediação paga pela família e taxa de sucesso paga pelo construtor,
 * por ano, por obra e por mediadora.
 */
export function buildRevenueScenario(h: BuildRevenueHypotheses, fees: Pick<FeeSettings, "buildMediationFeePct" | "buildSuccessFeePct">) {
  const volumeCents = h.worksPerYear * h.avgWorkValueCents;
  const mediationCents = Math.round((volumeCents * fees.buildMediationFeePct) / 100);
  const successCents = Math.round((volumeCents * fees.buildSuccessFeePct) / 100);
  const yearCents = mediationCents + successCents;
  return {
    volumeCents,
    mediationCents,
    successCents,
    yearCents,
    perWorkCents: Math.round((h.avgWorkValueCents * (fees.buildMediationFeePct + fees.buildSuccessFeePct)) / 100),
    perMediatorCents: h.mediators ? Math.round(yearCents / h.mediators) : 0,
    worksPerMediator: Math.round(h.worksPerYear / Math.max(1, h.mediators)),
  };
}

/** Valida as hipóteses vindas de um formulário (inteiros, não negativos, limites razoáveis). */
export function parseBuildRevenue(input: Record<string, unknown>): BuildRevenueHypotheses | null {
  const n = (v: unknown, max: number) => {
    const x = Number(v);
    return Number.isInteger(x) && x >= 0 && x <= max ? x : null;
  };
  const out = {
    worksPerYear: n(input.worksPerYear, 1_000_000),
    avgWorkValueCents: n(input.avgWorkValueCents, 10_000_000_000),
    mediators: n(input.mediators, 100_000),
  };
  return Object.values(out).every((v) => v !== null) ? (out as BuildRevenueHypotheses) : null;
}
