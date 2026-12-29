import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const dir = new URL(".", import.meta.url);
const load = (f: string) => JSON.parse(readFileSync(new URL(f, dir), "utf8")) as Record<string, string>;
const pt = load("pt.json");
const base = Object.keys(pt).sort();

// Garante que os idiomas completos têm exatamente as mesmas chaves que o pt.json.
test("todos os idiomas completos têm as mesmas chaves", () => {
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "pt.json")) {
    assert.deepEqual(Object.keys(load(f)).sort(), base, `${f} difere de pt.json`);
  }
});

// Os idiomas parciais (área do trabalhador) têm todas as chaves de quem procura trabalho, e nenhuma que o pt.json não tenha.
const WORKER_PREFIXES = ["work.", "tab.work.worker.", "role.work.", "notif.work", "area.work"];
// Avisos e erros que só a empresa vê (a web das empresas e o backoffice são só em pt-PT e en).
const BUSINESS_ONLY = ["notif.workInterest", "notif.workContactShared", "notif.workWithdrawn", "notif.workHireConfirmed",
  "work.err.planLimit", "work.err.impicRequired", "work.err.impicKind", "work.err.nifExists", "work.err.salaryRequired",
  "work.err.priceRequired", "work.err.proOnly", "work.err.alreadyInvited", "work.err.inviteLimit", "work.err.notConfirmed",
  "work.err.noSiteManagement", "work.err.alreadyCrew", "work.err.hasBuildRole",
  "work.err.verificationLocked", "work.err.minWageMissing", "work.err.belowMinWage", "work.err.inReview", "work.err.cannotPublish",
  "work.err.checklist", "work.err.noteRequired", "notif.workVerified", "notif.workVerificationRejected",
  "notif.workVerificationExpiring", "notif.workVerificationExpired", "notif.workOfferApproved", "notif.workOfferRejected"];
const isWorkerKey = (k: string) =>
  WORKER_PREFIXES.some((p) => k.startsWith(p)) && !BUSINESS_ONLY.includes(k) &&
  !k.startsWith("work.biz.") && !k.startsWith("work.admin.") && !k.startsWith("work.hire.");

test("idiomas parciais cobrem a área do trabalhador", () => {
  const worker = base.filter(isWorkerKey);
  assert.ok(worker.length > 100);
  const pdir = new URL("partial/", dir);
  for (const f of readdirSync(pdir).filter((f) => f.endsWith(".json"))) {
    const keys = Object.keys(JSON.parse(readFileSync(new URL(f, pdir), "utf8")));
    assert.deepEqual(keys.filter((k) => !(k in pt)), [], `${f} tem chaves que o pt.json não tem`);
    assert.deepEqual(worker.filter((k) => !keys.includes(k)), [], `${f} não tem estas chaves do trabalhador`);
  }
});

test("os marcadores {x} são os mesmos em todas as línguas", () => {
  const marks = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
  const pdir = new URL("partial/", dir);
  const files = [["en.json", load("en.json")], ...readdirSync(pdir).filter((f) => f.endsWith(".json"))
    .map((f) => [f, JSON.parse(readFileSync(new URL(f, pdir), "utf8"))])] as [string, Record<string, string>][];
  const bad: string[] = [];
  for (const [f, d] of files) for (const [k, v] of Object.entries(d)) if (pt[k] !== undefined && marks(v) !== marks(pt[k]!)) bad.push(`${f} ${k}`);
  assert.deepEqual(bad, []);
});
