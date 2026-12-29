import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateRegistration, ACCOUNT_TYPES, ACCOUNT_CHECKLIST } from "./registration.ts";
import { TABS } from "./tabs.ts";

// Os distritos vêm da lista importada (catalog.districts()); aqui basta um excerto.
const DISTRICTS = ["Porto", "Lisboa"];

const base = {
  type: "professional",
  name: "Tiago Moreira",
  email: "Tiago@Exemplo.pt",
  phone: "914 567 890",
  district: "Porto",
  password: "segredo123",
  terms: true,
  extra: { profession: "electrician", nif: "245678901", years: "8", activity: "yes", lixo: "x" } as Record<string, string>,
};

test("registo válido normaliza o email e só guarda os campos do tipo", () => {
  const r = validateRegistration(base, DISTRICTS);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.data.email, "tiago@exemplo.pt");
    assert.deepEqual(Object.keys(r.data.extra).sort(), ["activity", "nif", "profession", "years"]);
  }
});

test("erros pela mesma ordem do protótipo", () => {
  const err = (over: Partial<typeof base>) => {
    const r = validateRegistration({ ...base, ...over }, DISTRICTS);
    return r.ok ? null : r.error;
  };
  assert.equal(err({ type: "admin" }), "type");
  assert.equal(err({ name: " " }), "name");
  assert.equal(err({ email: "x@y" }), "email");
  assert.equal(err({ phone: "91234" }), "phone");
  assert.equal(err({ district: "Atlântida" }), "district");
  assert.equal(err({ password: "curta" }), "password");
  assert.equal(err({ terms: false }), "terms");
  assert.equal(err({ type: "builder", extra: { company: "X" } }), "licence");
});

test("todas as chaves de texto do registo e dos separadores existem em pt.json", () => {
  const pt = JSON.parse(readFileSync(new URL("../../i18n/src/pt.json", import.meta.url), "utf8")) as Record<string, string>;
  const keys: string[] = [];
  for (const tabs of Object.values(TABS)) for (const t of tabs) keys.push(t.labelKey);
  for (const t of ACCOUNT_TYPES) {
    keys.push(`reg.type.${t}.title`, `reg.type.${t}.desc`, `reg.type.${t}.sla`);
    for (const c of ACCOUNT_CHECKLIST[t]) keys.push(`reg.check.${c}`);
  }
  const missing = keys.filter((k) => !(k in pt));
  assert.deepEqual(missing, []);
});
