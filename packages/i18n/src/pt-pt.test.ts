import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

// A língua principal é o português de Portugal. Falha se os textos pt-PT (pt.json), o seed das contas demo
// ou o seed das listas tiverem palavras do português do Brasil.
const FORBIDDEN = [
  "tela", "telas", "celular", "celulares", "arquivo", "arquivos", "usuário", "usuários", "usuária", "usuárias",
  "cadastrar", "cadastro", "cadastre", "cadastrado", "salvar", "salve", "baixar", "baixe", "contato", "contatos",
  "equipe", "equipes", "ônibus", "trem", "trens", "você", "vocês",
];
const pattern = new RegExp(`(?<![\\p{L}])(${FORBIDDEN.join("|")})(?![\\p{L}])`, "giu");

const root = new URL("../../../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");

function offending(text: string): string[] {
  return [...new Set([...text.matchAll(pattern)].map((m) => m[0].toLowerCase()))];
}

test("pt.json só tem português de Portugal", () => {
  const pt = JSON.parse(read("packages/i18n/src/pt.json")) as Record<string, string>;
  const bad = Object.entries(pt).filter(([, v]) => offending(v).length > 0).map(([k, v]) => `${k}: ${v}`);
  assert.deepEqual(bad, []);
});

test("o seed (contas demo e listas) só tem português de Portugal", () => {
  const files = ["supabase/seed.sql", ...readdirSync(new URL("supabase/migrations/", root))
    .filter((f) => f.endsWith(".sql")).map((f) => `supabase/migrations/${f}`)];
  const bad: string[] = [];
  for (const f of files) {
    // Só os textos entre plicas (os dados), não os comentários nem o SQL.
    const strings = [...read(f).matchAll(/'((?:[^']|'')*)'/g)].map((m) => m[1] ?? "");
    for (const s of strings) for (const w of offending(s)) bad.push(`${f}: ${w} — ${s.slice(0, 80)}`);
  }
  assert.deepEqual(bad, []);
});

test("o detetor apanha as palavras proibidas", () => {
  assert.deepEqual(offending("Guarde o arquivo no seu celular"), ["arquivo", "celular"]);
  assert.deepEqual(offending("Guarde o ficheiro no seu telemóvel"), []);
  assert.deepEqual(offending("Estela e trema"), []);
});
