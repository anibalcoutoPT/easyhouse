import { test } from "node:test";
import assert from "node:assert/strict";
import {
  defaultChapterState, eligibleSupports, projectMoney, quickAnalysis, quoteTotal, simulateHouse, suggestedChapterCents,
  type QuoteLine,
} from "./build.ts";

const LSF = { key: "lsf", price_m2_cents: 100_000, months: 5, energy_class: "A+", kwh_m2_year: 25 };

test("simulador igual ao protótipo: LSF, 120 m², Leiria, médio", () => {
  // 120 × 1000 × 0,95 × 1 + 13 000 = 127 000 € → 117 000 a 137 000 €
  const r = simulateHouse({ areaM2: 120, district: "Leiria", finish: "medium" }, LSF);
  assert.equal(r.midCents, 12_700_000);
  assert.equal(r.lowCents, 11_700_000);
  assert.equal(r.highCents, 13_700_000);
  assert.equal(r.months, 5);
  assert.equal(r.energyClass, "A+");
  assert.equal(r.energyYearCents, 60_000); // 120 × 25 × 0,20 € = 600 €
});

test("apoios: jovens com primeira habitação têm garantia e isenção; o resto depende do crédito", () => {
  assert.deepEqual(eligibleSupports({ upTo35: true, firstHome: true, withCredit: true }),
    ["young_guarantee", "young_tax_exemption", "construction_vat", "construction_credit", "municipal"]);
  assert.deepEqual(eligibleSupports({ upTo35: false, firstHome: true, withCredit: false }), ["construction_vat", "municipal"]);
});

const p1042: QuoteLine[] = [
  ["design", 0.05], ["licensing", 0.02], ["site_safety", 0.02], ["earthworks", 0.03], ["foundations", 0.08],
  ["structure", 0.17], ["roof", 0.07], ["exterior_walls", 0.09], ["interior_walls", 0.04], ["transport", 0.03],
  ["windows", 0.07], ["electrical", 0.05], ["plumbing_gas", 0.04], ["heating_heat_pump", 0.05], ["renewables", 0.03],
  ["finishes", 0.06], ["kitchen_bathrooms", 0.05], ["landscaping", 0.02], ["utility_connections", 0.01], ["certification", 0.02],
].map(([k, s]) => {
  const key = k as string;
  const state = ["licensing", "landscaping", "utility_connections"].includes(key) ? "excluded" : key === "renewables" ? "optional" : "included";
  return { chapter_key: key, state, amount_cents: state === "excluded" ? 0 : suggestedChapterCents(140, 125_000, s as number) } as QuoteLine;
});

test("orçamento P-1042 do protótipo: total só dos incluídos", () => {
  assert.equal(quoteTotal(p1042), 16_100_000);
});

test("análise rápida: não inclui, ~5% a mais, renováveis opcionais, €/m² dentro do distrito", () => {
  const a = quickAnalysis(p1042, 140, { minCents: 110_000, maxCents: 140_000 });
  assert.deepEqual(a.excluded, ["licensing", "landscaping", "utility_connections"]);
  assert.equal(a.extraCents, 800_000); // 5% de 161 000 € = 8 050 € → 8 000 €
  assert.equal(a.renewablesNotIncluded, true);
  assert.equal(a.pricePerM2Cents, 115_000);
  assert.equal(a.verdict, "within");
  assert.equal(quickAnalysis(p1042, 140, { minCents: 120_000, maxCents: 140_000 }).verdict, "below");
  assert.equal(quickAnalysis(p1042, 140, null).verdict, "unknown");
});

test("formulário do construtor: capítulos 17–19 por classificar", () => {
  assert.equal(defaultChapterState(16), "included");
  assert.equal(defaultChapterState(17), "");
  assert.equal(defaultChapterState(20), "included");
});

test("dinheiro da obra: 3 etapas pagas (45%), a 4.ª (15%) na caução", () => {
  const stages = [10, 15, 20, 15, 15, 15, 10].map((pct, i) => ({ pct, status: i < 3 ? "paid" : i === 3 ? "inspection" : "pending" }));
  assert.deepEqual(projectMoney(12_400_000, stages), { paidCents: 5_580_000, heldCents: 1_860_000, missingCents: 4_960_000 });
});
