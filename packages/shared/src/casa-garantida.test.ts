import { test } from "node:test";
import assert from "node:assert/strict";
import { STAGE_CHECKLIST, platformRevenue } from "./casa-garantida.ts";
import { stageApprovalMovements } from "./fees.ts";

// Obra da Ana no seed: 124 000 €, etapas 10/15/20/15/15/15/10 %, mediação 2 %, sucesso 1,5 %.
const STAGES = [10, 15, 20, 15, 15, 15, 10].map((pct, i) => ({ ord: i + 1, pct }));
const C = 12_400_000;
const get = (ms: ReturnType<typeof stageApprovalMovements>, type: string) => ms.find((m) => m.type === type)?.amountCents ?? 0;

test("aprovar a etapa 4: igual ao pgTAP (18 600 € → 279 € de taxa, depósito da etapa 5)", () => {
  const ms = stageApprovalMovements(C, STAGES, 4);
  assert.equal(get(ms, "fee_success"), 27_900);
  assert.equal(get(ms, "release"), 1_832_100);
  assert.equal(get(ms, "deposit"), 1_860_000);
  assert.equal(get(ms, "fee_mediation_award"), 0);
});

test("mediação: metade na etapa 1, metade na etapa 7; a etapa 7 não tem depósito seguinte", () => {
  assert.equal(get(stageApprovalMovements(C, STAGES, 1), "fee_mediation_award"), 124_000);
  const last = stageApprovalMovements(C, STAGES, 7);
  assert.equal(get(last, "fee_mediation_handover"), 124_000);
  assert.equal(get(last, "deposit"), 0);
});

test("a obra inteira rende 2 % + 1,5 % do contrato", () => {
  const all = STAGES.flatMap((s) => stageApprovalMovements(C, STAGES, s.ord))
    .map((m) => ({ type: m.type, amount_cents: m.amountCents }));
  const r = platformRevenue(all);
  assert.equal(r.mediationCents, 248_000);
  assert.equal(r.successCents, 186_000);
});

test("checklist com o número de pontos da BD (stage_checklist_size)", () => {
  assert.deepEqual(Object.values(STAGE_CHECKLIST).map((c) => c.length), [3, 3, 3, 4, 3, 3, 3]);
});
