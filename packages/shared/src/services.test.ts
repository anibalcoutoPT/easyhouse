import { test } from "node:test";
import assert from "node:assert/strict";
import { clientActions, clientFee, effectivePrice, formatEur, shortName, slotParts, trackIndex } from "./services.ts";

test("linha de estado: reviewed conta como pago e disputed fica em trabalho feito", () => {
  assert.equal(trackIndex("requested"), 0);
  assert.equal(trackIndex("paid"), 4);
  assert.equal(trackIndex("reviewed"), 4);
  assert.equal(trackIndex("disputed"), 3);
});

test("ações do cliente: libertar pagamento só depois de trabalho feito", () => {
  assert.equal(clientActions("on_the_way", null).release, false);
  assert.equal(clientActions("done", null).release, true);
  assert.equal(clientActions("confirmed", null).cancel, true);
  assert.equal(clientActions("done", null).cancel, false);
});

test("garantia de 30 dias só dentro do prazo", () => {
  const now = new Date("2026-12-07T10:00:00Z");
  assert.equal(clientActions("paid", "2026-12-20T00:00:00Z", now).guarantee, true);
  assert.equal(clientActions("reviewed", "2026-12-01T00:00:00Z", now).guarantee, false);
});

test("preços: ajuste em euros inteiros e taxa de serviço de 3%", () => {
  assert.equal(effectivePrice(4300, 1.1), 4700);
  assert.equal(effectivePrice(4300, 0.9), 3900);
  assert.equal(clientFee(5300, 3), 159);
});

test("formatação de euros e nomes curtos", () => {
  assert.match(formatEur(5300, "pt"), /^53\s?€$/);
  assert.match(formatEur(5459, "pt"), /^54,59\s?€$/);
  assert.equal(shortName("Carla Mendes"), "Carla M.");
});

test("vagas: hoje, amanhã e dia da semana (hora de Lisboa)", () => {
  const now = new Date("2026-12-07T10:00:00Z"); // segunda
  assert.deepEqual(slotParts("2026-12-07T16:00:00Z", "pt", now), { kind: "today", time: "16:00", day: "" });
  assert.equal(slotParts("2026-12-08T09:00:00Z", "pt", now).kind, "tomorrow");
  assert.equal(slotParts("2026-12-10T15:00:00Z", "pt", now).day, "Qui");
});
