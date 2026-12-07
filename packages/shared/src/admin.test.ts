import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_BUILD_REVENUE, DEFAULT_SERVICES_REVENUE, addBusinessDays, buildRevenueScenario, parseBuildRevenue,
  parseServicesRevenue, servicesRevenue, slaState,
} from "./admin.ts";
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

test("receita Construir: cenário do protótipo (630 000 € por ano)", () => {
  const r = buildRevenueScenario(DEFAULT_BUILD_REVENUE, DEFAULT_FEES);
  assert.equal(r.volumeCents, 1_800_000_000);
  assert.equal(r.mediationCents, 36_000_000);
  assert.equal(r.successCents, 27_000_000);
  assert.equal(r.yearCents, 63_000_000);
  assert.equal(r.perWorkCents, 525_000);
  assert.equal(r.perMediatorCents, 15_750_000);
  assert.equal(r.worksPerMediator, 30);
  assert.equal(buildRevenueScenario({ ...DEFAULT_BUILD_REVENUE, mediators: 0 }, DEFAULT_FEES).perMediatorCents, 0);
});

test("hipóteses Construir: só inteiros não negativos", () => {
  assert.deepEqual(parseBuildRevenue({ worksPerYear: "150", avgWorkValueCents: 15000000, mediators: 5 }),
    { worksPerYear: 150, avgWorkValueCents: 15000000, mediators: 5 });
  assert.equal(parseBuildRevenue({ worksPerYear: -1, avgWorkValueCents: 1, mediators: 1 }), null);
  assert.equal(parseBuildRevenue({ worksPerYear: 1, avgWorkValueCents: 1.5, mediators: 1 }), null);
  assert.equal(parseBuildRevenue({ worksPerYear: 1, avgWorkValueCents: 1 }), null);
});

test("SLA: dias úteis saltam o fim de semana", () => {
  // sexta 4 dez 2026, 10:00 UTC + 3 dias úteis = quarta 9 dez
  const fri = new Date("2026-12-04T10:00:00Z");
  assert.equal(addBusinessDays(fri, 3).toISOString(), "2026-12-09T10:00:00.000Z");
  assert.equal(addBusinessDays(fri, 5).toISOString(), "2026-12-11T10:00:00.000Z");
  const s = slaState(fri, { businessDays: 3 }, new Date("2026-12-09T09:00:00Z"));
  assert.equal(s.overdue, false);
  assert.equal(s.hoursLeft, 1);
  assert.equal(slaState(fri, { businessDays: 3 }, new Date("2026-12-09T11:00:00Z")).overdue, true);
  assert.equal(slaState(fri, { hours: 48 }, new Date("2026-12-06T09:00:00Z")).hoursLeft, 1);
});
