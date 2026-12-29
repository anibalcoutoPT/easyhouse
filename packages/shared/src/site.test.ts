import { test } from "node:test";
import assert from "node:assert/strict";
import { barPct, centsToCsv, daysLeft, generatePin, normalizeInvoiceReading, toCsv, workLight } from "./site.ts";

test("semáforo igual a public.work_light", () => {
  assert.equal(workLight(0, 4.9), "green");
  assert.equal(workLight(0, -20), "green");
  assert.equal(workLight(0, 5), "yellow");
  assert.equal(workLight(3, -7.5), "yellow");
  assert.equal(workLight(7, 15), "yellow");
  assert.equal(workLight(8, 0), "red");
  assert.equal(workLight(0, 15.1), "red");
});

test("PIN com 6 dígitos e sem sequências óbvias", () => {
  const seq = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.3, 0.1, 0.9, 0.2, 0.8];
  let i = 0;
  const pin = generatePin(() => seq[i++]!);
  assert.match(pin, /^\d{6}$/);
  assert.equal(pin, "731928");
  let j = 0;
  const zeros = [0, 0, 0, 0, 0, 0, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4];
  assert.equal(generatePin(() => zeros[j++]!), "987654");
});

const CHAPTERS = ["structure", "roof"];

test("leitura de fatura: limpa NIF, completa o total e rejeita capítulos desconhecidos", () => {
  const r = normalizeInvoiceReading({
    supplier: "Betões do Lis", supplier_nif: "500 998 877", date: "2026-11-30",
    net_cents: 10000, vat_cents: 2300, chapter_key: "piscina",
  }, CHAPTERS);
  assert.deepEqual(r, {
    supplier: "Betões do Lis", supplier_nif: "500998877", date: "2026-11-30",
    net_cents: 10000, vat_cents: 2300, total_cents: 12300, chapter_key: null,
  });
  const incoherent = normalizeInvoiceReading({ total_cents: 5000, net_cents: 1000, vat_cents: 1000 }, CHAPTERS);
  assert.equal(incoherent?.net_cents, null);
  assert.equal(incoherent?.total_cents, 5000);
  assert.equal(normalizeInvoiceReading("texto", CHAPTERS), null);
  assert.equal(normalizeInvoiceReading({ date: "30/11/2026" }, CHAPTERS), null);
});

test("CSV para o Excel em PT: ponto e vírgula, vírgula decimal, sem fórmulas", () => {
  assert.equal(centsToCsv(123456), "1234,56");
  const csv = toCsv(["a", "b"], [["=SOMA(1)", 'diz "olá"; adeus']]);
  assert.equal(csv, "﻿a;b\r\n'=SOMA(1);\"diz \"\"olá\"\"; adeus\"\r\n");
});

test("dias que faltam e barras", () => {
  const now = new Date("2026-12-08T12:00:00Z");
  assert.equal(daysLeft("2026-12-26T12:00:00Z", now), 18);
  assert.equal(daysLeft("2026-12-01T00:00:00Z", now), 0);
  assert.equal(barPct(50, 200), 25);
  assert.equal(barPct(300, 200), 100);
});

test("euros escritos à mão → cêntimos", async () => {
  const { parseEurToCents } = await import("./site.ts");
  assert.equal(parseEurToCents("480"), 48000);
  assert.equal(parseEurToCents("480,5"), 48050);
  assert.equal(parseEurToCents("1.234,56 €"), 123456);
  assert.equal(parseEurToCents("1.234"), 123400);
  assert.equal(parseEurToCents("12.5"), 1250);
  assert.equal(parseEurToCents("abc"), null);
  assert.equal(parseEurToCents(""), null);
});
