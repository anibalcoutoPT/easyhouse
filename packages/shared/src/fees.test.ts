import { test } from "node:test";
import assert from "node:assert/strict";
import { splitServicePayment, mediationFee, stageFees } from "./fees.ts";

test("marcação de 100 € → cliente paga 103 €, profissional recebe 88 €", () => {
  const r = splitServicePayment(10000);
  assert.equal(r.clientPays, 10300);
  assert.equal(r.professionalReceives, 8800);
  assert.equal(r.platformFee, 1500);
});

test("mediação de 200.000 € → 4.000 € em duas metades", () => {
  const r = mediationFee(20_000_000);
  assert.equal(r.total, 400_000);
  assert.equal(r.atAward + r.atHandover, r.total);
});

test("etapa de 30.000 € → success fee 450 €", () => {
  assert.equal(stageFees(3_000_000).successFee, 45_000);
});
