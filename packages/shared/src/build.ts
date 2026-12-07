// Regras de Construir partilhadas pela web e pela app (docs/08: V.casa_familia_*, V.casa_construtor_*).
// Tudo determinístico e em cêntimos; os valores de referência vêm da BD (build_solutions, settings.build_simulator).

/** As 6 fases do percurso da família (FASES). `families.stage` é o índice. */
export const JOURNEY_PHASES = ["meet", "land", "design_licence", "choose_builder", "works", "keys"] as const;

export const TYPOLOGIES = ["annex_t0", "t1", "t2", "t3", "t4"] as const;
export type Typology = (typeof TYPOLOGIES)[number];

export const FINISHES = ["basic", "medium", "superior"] as const;
export type Finish = (typeof FINISHES)[number];

/** Orçamento total do pedido (pedidoForm), em cêntimos. */
export const BUDGET_RANGES = [
  { min: 4_000_000, max: 8_000_000 },
  { min: 10_000_000, max: 13_000_000 },
  { min: 13_000_000, max: 17_000_000 },
] as const;

export const QUOTE_LINE_STATES = ["included", "excluded", "optional"] as const;
export type QuoteLineState = (typeof QUOTE_LINE_STATES)[number];

export interface BuildSolution {
  key: string;
  price_m2_cents: number;
  months: number;
  energy_class: string;
  kwh_m2_year: number;
}

export interface SimulatorSettings {
  regions: Record<string, number>;
  finishes: Record<string, number>;
  fixedCostCents: number;
  rangePct: number;
  energyCentsPerKwh: number;
  extraForExcludedPct: number;
}

export const DEFAULT_SIMULATOR: SimulatorSettings = {
  regions: { Lisboa: 1.12, Porto: 1.06, Braga: 0.98, Coimbra: 0.95, Leiria: 0.95, "Santarém": 0.93, "Évora": 0.9, Faro: 1.08 },
  finishes: { basic: 0.9, medium: 1, superior: 1.2 },
  fixedCostCents: 1_300_000,
  rangePct: 8,
  energyCentsPerKwh: 20,
  extraForExcludedPct: 5,
};

const roundTo = (cents: number, stepCents: number) => Math.round(cents / stepCents) * stepCents;

/**
 * simCalc do protótipo: área × €/m² da solução × fator do distrito × fator do acabamento + custo fixo
 * (projeto, licenças, ligações). Intervalo ±rangePct arredondado ao milhar de euros.
 */
export function simulateHouse(
  input: { areaM2: number; district: string; finish: string },
  solution: BuildSolution,
  cfg: SimulatorSettings = DEFAULT_SIMULATOR,
) {
  const region = cfg.regions[input.district] ?? 1;
  const finish = cfg.finishes[input.finish] ?? 1;
  const mid = input.areaM2 * solution.price_m2_cents * region * finish + cfg.fixedCostCents;
  return {
    lowCents: roundTo(mid * (1 - cfg.rangePct / 100), 100_000),
    highCents: roundTo(mid * (1 + cfg.rangePct / 100), 100_000),
    midCents: Math.round(mid),
    months: solution.months,
    energyClass: solution.energy_class,
    energyYearCents: roundTo((input.areaM2 * solution.kwh_m2_year * cfg.energyCentsPerKwh), 100),
  };
}

export type SupportKey = "young_guarantee" | "young_tax_exemption" | "construction_vat" | "construction_credit" | "municipal";

/** Apoios a que a família pode ser elegível (regra fixa do protótipo; a mediadora confirma). */
export function eligibleSupports(input: { upTo35: boolean; firstHome: boolean; withCredit: boolean }): SupportKey[] {
  const out: SupportKey[] = [];
  if (input.upTo35 && input.firstHome) out.push("young_guarantee", "young_tax_exemption");
  out.push("construction_vat");
  if (input.withCredit) out.push("construction_credit");
  out.push("municipal");
  return out;
}

export interface QuoteLine {
  chapter_key: string;
  state: QuoteLineState;
  amount_cents: number;
}

/** Total chave na mão: só os capítulos incluídos (total() do protótipo). */
export function quoteTotal(lines: readonly QuoteLine[]): number {
  return lines.filter((l) => l.state === "included").reduce((a, l) => a + l.amount_cents, 0);
}

/** Sugestão de valor por capítulo no formulário do construtor: área × €/m² × peso, arredondado a 10 €. */
export function suggestedChapterCents(areaM2: number, priceM2Cents: number, share: number): number {
  return roundTo(areaM2 * priceM2Cents * share, 1_000);
}

/** No orcForm do protótipo, os capítulos 17–19 (cozinha, exteriores, ligações) começam por classificar. */
export function defaultChapterState(sort: number): QuoteLineState | "" {
  return sort <= 16 || sort === 20 ? "included" : "";
}

export type PriceVerdict = "within" | "below" | "above" | "unknown";

/**
 * "Análise rápida do assistente": regra determinística do protótipo (ramo "analis" de reply()).
 *  - o que não inclui e quanto, em média, custa a mais (extraForExcludedPct do total, ao milhar);
 *  - renováveis como opcional ou não incluídos: a classe pode descer de A+ para A;
 *  - €/m² comparado com o intervalo dos construtores ativos no distrito.
 */
export function quickAnalysis(
  lines: readonly QuoteLine[],
  areaM2: number,
  districtRange: { minCents: number; maxCents: number } | null,
  cfg: Pick<SimulatorSettings, "extraForExcludedPct"> = DEFAULT_SIMULATOR,
) {
  const total = quoteTotal(lines);
  const excluded = lines.filter((l) => l.state === "excluded").map((l) => l.chapter_key);
  const renewables = lines.find((l) => l.chapter_key === "renewables");
  const pricePerM2Cents = roundTo(total / areaM2, 100);
  let verdict: PriceVerdict = "unknown";
  if (districtRange) {
    verdict = pricePerM2Cents < districtRange.minCents ? "below" : pricePerM2Cents > districtRange.maxCents ? "above" : "within";
  }
  return {
    totalCents: total,
    excluded,
    extraCents: excluded.length ? roundTo((total * cfg.extraForExcludedPct) / 100, 100_000) : 0,
    renewablesNotIncluded: !!renewables && renewables.state !== "included",
    pricePerM2Cents,
    verdict,
  };
}

export type StageStatus = "pending" | "in_progress" | "inspection" | "corrections" | "paid";

/** Dinheiro da obra (obraNums): pago ao construtor, na caução (etapa em curso já depositada), por depositar. */
export function projectMoney(contractCents: number, stages: readonly { pct: number; status: StageStatus | string }[]) {
  const paidPct = stages.filter((s) => s.status === "paid").reduce((a, s) => a + s.pct, 0);
  const current = stages.find((s) => s.status !== "paid");
  const paid = Math.round((paidPct * contractCents) / 100);
  const deposited = paid + (current ? Math.round((current.pct * contractCents) / 100) : 0);
  return { paidCents: paid, heldCents: deposited - paid, missingCents: contractCents - deposited };
}

/** Disponibilidade desatualizada: o construtor deve atualizá-la pelo menos a cada 60 dias. */
export function availabilityStale(updatedAt: string, now = new Date()): boolean {
  return now.getTime() - new Date(updatedAt).getTime() > 60 * 86_400_000;
}

/** Dias até uma data (documentos a expirar). */
export function daysUntil(date: string, now = new Date()): number {
  const d = new Date(`${date.slice(0, 10)}T00:00:00Z`).getTime();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((d - today) / 86_400_000);
}
