import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// As listas da plataforma vivem na BD (catalog_items) e geram-se no backoffice (ecrã "Listas").
// Este teste falha se voltarem a aparecer no código os arrays fixos que foram migrados, ou os textos no i18n.
const root = fileURLToPath(new URL("../../../", import.meta.url));
const DIRS = ["apps/web/src", "apps/mobile/app", "apps/mobile/components", "apps/mobile/lib", "packages/shared/src"];

function files(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (name === "node_modules" || name.startsWith(".")) continue;
    if (statSync(p).isDirectory()) out.push(...files(p));
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\.ts$/.test(name) && name !== "database.types.ts") out.push(p);
  }
  return out;
}

const FORBIDDEN: [RegExp, string][] = [
  [/\b(DISTRICTS|PROFESSIONS|TYPOLOGIES|FINISHES|BUDGET_RANGES|CHAPTER_KEYS|REJECT_REASONS|EXPENSE_KINDS|STAGE_CHECKLIST|ACCOUNT_DOCS)\b/, "constante de uma lista migrada"],
  [/\bconst CRITERIA\s*=/, "critérios de avaliação fixos"],
  [/"annex_t0",\s*"t1"/, "tipologias fixas"],
  [/"basic",\s*"medium",\s*"superior"/, "acabamentos fixos"],
  [/"punctuality",\s*"quality"|"quality",\s*"schedule"/, "critérios de avaliação fixos"],
  [/"Aveiro",\s*"Beja"/, "distritos fixos"],
  [/"material",\s*"labour"/, "categorias de custo fixas"],
  [/"invalid_documents",\s*"licence_invalid"/, "motivos de rejeição fixos"],
  [/"licence_posted"|"design",\s*"licensing"/, "pontos de vistoria ou capítulos fixos"],
  [/`(profession|serv|problem|urg|build\.chapter|build\.stage|build\.check|build\.typology|build\.solution|build\.finish|build\.criteria|services\.criteria|reg\.doc|admin\.reject|site\.expenseKind)\.\$\{/, "texto de lista lido do i18n"],
];

test("nenhum array fixo de uma lista migrada voltou ao código", () => {
  const hits: string[] = [];
  for (const d of DIRS) {
    for (const f of files(join(root, d))) {
      const lines = readFileSync(f, "utf8").split(/\r?\n/);
      lines.forEach((line, i) => {
        for (const [re, why] of FORBIDDEN) if (re.test(line)) hits.push(`${f.slice(root.length)}:${i + 1} ${why}: ${line.trim().slice(0, 100)}`);
      });
    }
  }
  assert.deepEqual(hits, []);
});

test("os textos das listas já não estão no i18n (estão em catalog_items)", () => {
  const prefixes = ["profession.", "serv.", "problem.", "urg.", "build.chapter.", "build.stage.", "build.check.", "build.typology.",
    "build.solution.", "build.finish.", "build.criteria.", "services.criteria.", "reg.doc.", "admin.reject.", "site.expenseKind."];
  for (const f of ["pt.json", "en.json"]) {
    const keys = Object.keys(JSON.parse(readFileSync(join(root, "packages/i18n/src", f), "utf8")));
    assert.deepEqual(keys.filter((k) => prefixes.some((p) => k.startsWith(p))), [], f);
  }
});
