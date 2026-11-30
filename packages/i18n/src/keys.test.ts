import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

// Garante que todos os idiomas têm exatamente as mesmas chaves que o pt.json.
test("todos os idiomas têm as mesmas chaves", () => {
  const dir = new URL(".", import.meta.url);
  const load = (f: string) => JSON.parse(readFileSync(new URL(f, dir), "utf8")) as Record<string, string>;
  const base = Object.keys(load("pt.json")).sort();
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "pt.json")) {
    assert.deepEqual(Object.keys(load(f)).sort(), base, `${f} difere de pt.json`);
  }
});
