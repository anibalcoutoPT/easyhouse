import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SERVICES_REVENUE, parseServicesRevenue, servicesRevenue } from "./admin.ts";
import { DEFAULT_FEES } from "./fees.ts";

test("receita Serviços: valores do protótipo (28 222 € por mês)", () => {
  const r = servicesRevenue(DEFAULT_SERVICES_REVENUE, DEFAULT_FEES, { proMonthlyCents: 2900, casaTranquilaMonthlyCents: 700 });
  assert.equal(r.gmvCents, 17_100_000);
  assert.equal(r.commissionCents, 2_052_000);
  assert.equal(r.clientFeeCents, 513_000);
  assert.equal(r.proCents, 110_200);
  assert.equal(r.casaTranquilaCents, 147_000);
  assert.equal(r.monthCents, 2_822_200);
  assert.equal(r.yearCents, 33_866_400);
});

test("hipóteses: só inteiros não negativos", () => {
  assert.deepEqual(parseServicesRevenue({ paidJobsPerMonth: "2000", avgTicketCents: 9500, proSubscribers: 0, casaTranquilaSubscribers: 1 }),
    { paidJobsPerMonth: 2000, avgTicketCents: 9500, proSubscribers: 0, casaTranquilaSubscribers: 1 });
  assert.equal(parseServicesRevenue({ paidJobsPerMonth: -1, avgTicketCents: 1, proSubscribers: 1, casaTranquilaSubscribers: 1 }), null);
  assert.equal(parseServicesRevenue({ paidJobsPerMonth: 1.5, avgTicketCents: 1, proSubscribers: 1, casaTranquilaSubscribers: 1 }), null);
});
