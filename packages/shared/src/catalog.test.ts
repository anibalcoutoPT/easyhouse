import { test } from "node:test";
import assert from "node:assert/strict";
import { createCatalog, createCatalogLoader, requiredDocs, budgetRanges, finishFactors, reviewStars, textIn, type CatalogItem } from "./catalog.ts";

const item = (list: string, key: string, labels: Record<string, string>, extra: Record<string, unknown> = {}, o: Partial<CatalogItem> = {}): CatalogItem => ({
  id: `${list}:${key}`, list, key, labels, extra, parent: null, sort: 0, active: true, synonyms: [], ...o,
});

const snapshot = {
  items: [
    item("typologies", "t2", { "pt-PT": "T2" }, {}, { sort: 2 }),
    item("typologies", "t1", { "pt-PT": "T1", en: "One bedroom" }, {}, { sort: 1 }),
    item("typologies", "annex_t0", { "pt-PT": "Anexo T0" }, {}, { sort: 0, active: false }),
    item("service_categories", "plumber", { "pt-PT": "Canalizador", en: "Plumber" }),
    item("service_catalog", "plumber.fix_leak", { "pt-PT": "Reparar fuga" }, { ref_price_cents: 4500 }, { parent: "service_categories:plumber" }),
    item("urgency_types", "water_leak", { "pt-PT": "Fuga de água" }, { tip1: { "pt-PT": "Feche a água", en: "Turn off the water" } }),
    item("document_types", "impic_licence", { "pt-PT": "Alvará" }, { account_types: ["builder"] }, { sort: 1 }),
    item("document_types", "liability_insurance", { "pt-PT": "Seguro" }, { account_types: ["professional", "builder"] }, { sort: 2 }),
    item("document_types", "other", { "pt-PT": "Outro" }, { account_types: [] }, { sort: 3 }),
    item("budget_ranges", "b40_80", { "pt-PT": "40 000 a 80 000 €" }, { min_cents: 4_000_000, max_cents: 8_000_000 }),
    item("finishes", "basic", { "pt-PT": "Básico" }, { factor: 0.9 }),
  ],
  districts: [{ code: "13", name: "Porto", active: true }, { code: "99", name: "Antigo", active: false }],
};

test("os itens ativos vêm por ordem; os inativos só em allItems", () => {
  const cat = createCatalog(snapshot);
  assert.deepEqual(cat.keys("typologies"), ["t1", "t2"]);
  assert.equal(cat.allItems("typologies").length, 3);
  assert.equal(cat.label("typologies", "annex_t0"), "Anexo T0", "registos antigos continuam a mostrar o nome");
});

test("o nome cai para pt-PT quando falta a tradução", () => {
  const en = createCatalog(snapshot, "en");
  assert.equal(en.label("typologies", "t1"), "One bedroom");
  assert.equal(en.label("typologies", "t2"), "T2");
  assert.equal(en.label("typologies", "t9"), "t9", "item desconhecido mostra a key");
  assert.equal(en.text("urgency_types", "water_leak", "tip1"), "Turn off the water");
  assert.equal(en.withLang("ro").text("urgency_types", "water_leak", "tip1"), "Feche a água");
  assert.equal(textIn({ "pt-PT": "Olá", en: "  " }, "en"), "Olá");
});

test("subcategorias, documentos pedidos, escalões e acabamentos vêm da lista", () => {
  const cat = createCatalog(snapshot);
  assert.deepEqual(cat.children("service_catalog", "service_categories", "plumber").map((i) => i.key), ["plumber.fix_leak"]);
  assert.deepEqual(requiredDocs(cat, "builder"), ["impic_licence", "liability_insurance"]);
  assert.deepEqual(requiredDocs(cat, "client"), []);
  assert.deepEqual(budgetRanges(cat), [{ key: "b40_80", min: 4_000_000, max: 8_000_000 }]);
  assert.deepEqual(finishFactors(cat), { basic: 0.9 });
  assert.deepEqual(cat.districts(), ["Porto"]);
});

test("média das estrelas igual a public.review_stars", () => {
  assert.equal(reviewStars({ quality: 5, schedule: 4, price: 5, communication: 4 }), 4.5);
  assert.equal(reviewStars({}), 0);
});

test("a cache dura 10 minutos, junta pedidos simultâneos e aguenta falhas", async () => {
  let calls = 0;
  let fail = false;
  const load = createCatalogLoader(async () => {
    calls++;
    if (fail) throw new Error("sem rede");
    return snapshot;
  }, 1000);
  const t0 = Date.now();
  await Promise.all([load(t0), load(t0)]);
  assert.equal(calls, 1);
  await load(t0 + 500);
  assert.equal(calls, 1, "dentro do prazo não volta a pedir");
  fail = true;
  assert.equal(await load(t0 + 5000), snapshot, "se falhar, usa o último snapshot");
  assert.equal(calls, 2);
  load.invalidate();
  fail = false;
  await load();
  assert.equal(calls, 3);
});
