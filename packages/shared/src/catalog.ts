// Listas da plataforma (catalog_lists / catalog_items): leitura partilhada pela web e pela app.
// A fonte é a BD (função catalog_snapshot); aqui só se lê, ordena e escolhe a língua (cai para pt-PT).
import { z } from "zod";

export const PT = "pt-PT";
/** Cache das listas na web e na app: 10 minutos. */
export const CATALOG_TTL_MS = 10 * 60 * 1000;

export type Labels = Record<string, string>;

export interface CatalogItem {
  id: string;
  list: string;
  key: string;
  labels: Labels;
  extra: Record<string, unknown>;
  parent: string | null;
  sort: number;
  active: boolean;
  synonyms: string[];
}

export interface District {
  code: string;
  name: string;
  active: boolean;
}

export interface CatalogSnapshot {
  items: CatalogItem[];
  districts: District[];
}

export const EMPTY_SNAPSHOT: CatalogSnapshot = { items: [], districts: [] };

/** Texto na língua pedida ou, se faltar, em pt-PT (o mesmo que public.catalog_label). */
export function textIn(labels: Labels | null | undefined, lang: string): string {
  if (!labels) return "";
  return labels[lang]?.trim() || labels[PT] || "";
}

export interface Catalog {
  readonly lang: string;
  /** Itens ativos da lista, por ordem (para escolher). */
  items(list: string): CatalogItem[];
  /** Todos os itens, ativos e inativos (para mostrar registos antigos). */
  allItems(list: string): CatalogItem[];
  keys(list: string): string[];
  item(list: string, key: string): CatalogItem | undefined;
  byId(id: string): CatalogItem | undefined;
  /** Nome do item na língua da interface; um item desconhecido mostra a própria key (vazio → ""). */
  label(list: string, key: string | number | null | undefined): string;
  extra<T = unknown>(list: string, key: string, field: string): T | undefined;
  /** Campo extra traduzível (text_i18n), na língua da interface. */
  text(list: string, key: string, field: string): string;
  /** Itens ativos cujo pai é o item `parentKey` da lista-pai. */
  children(list: string, parentList: string, parentKey: string): CatalogItem[];
  /** Nomes dos distritos ativos (os registos guardam o nome). */
  districts(): string[];
  withLang(lang: string): Catalog;
}

export function createCatalog(snapshot: CatalogSnapshot | null | undefined, lang: string = PT): Catalog {
  const snap = snapshot ?? EMPTY_SNAPSHOT;
  const byList = new Map<string, CatalogItem[]>();
  const byId = new Map<string, CatalogItem>();
  for (const it of snap.items) {
    byId.set(it.id, it);
    const arr = byList.get(it.list) ?? [];
    arr.push(it);
    byList.set(it.list, arr);
  }
  for (const arr of byList.values()) arr.sort((a, b) => a.sort - b.sort || a.key.localeCompare(b.key));
  const all = (list: string) => byList.get(list) ?? [];
  const item = (list: string, key: string) => all(list).find((i) => i.key === key);

  const cat: Catalog = {
    lang,
    items: (list) => all(list).filter((i) => i.active),
    allItems: all,
    keys: (list) => cat.items(list).map((i) => i.key),
    item,
    byId: (id) => byId.get(id),
    label: (list, key) => {
      if (key == null || key === "") return "";
      const k = String(key);
      const it = item(list, k);
      return it ? textIn(it.labels, lang) : k;
    },
    extra: <T,>(list: string, key: string, field: string) => item(list, key)?.extra[field] as T | undefined,
    text: (list, key, field) => textIn(item(list, key)?.extra[field] as Labels | undefined, lang),
    children: (list, parentList, parentKey) => {
      const parent = item(parentList, parentKey);
      return parent ? cat.items(list).filter((i) => i.parent === parent.id) : [];
    },
    districts: () => snap.districts.filter((d) => d.active).map((d) => d.name),
    withLang: (l) => createCatalog(snap, l),
  };
  return cat;
}

/**
 * Carrega o snapshot uma vez e guarda-o durante `ttlMs`. Pedidos simultâneos partilham a mesma chamada;
 * se a BD falhar, continua com o último snapshot conhecido.
 */
export function createCatalogLoader(fetchSnapshot: () => Promise<CatalogSnapshot>, ttlMs = CATALOG_TTL_MS) {
  let value: CatalogSnapshot | null = null;
  let at = 0;
  let pending: Promise<CatalogSnapshot> | null = null;
  const load = async (now = Date.now()): Promise<CatalogSnapshot> => {
    if (value && now - at < ttlMs) return value;
    if (!pending) {
      pending = fetchSnapshot()
        .then((v) => {
          value = v;
          at = Date.now();
          return v;
        })
        .catch((e) => {
          if (value) return value;
          throw e;
        })
        .finally(() => {
          pending = null;
        });
    }
    return pending;
  };
  return Object.assign(load, {
    /** Esquece o snapshot (ex.: depois de alterar uma lista no backoffice). */
    invalidate: () => {
      at = 0;
    },
  });
}

// ---------------------------------------------------------------------------
// Atalhos para listas com significado nas regras
// ---------------------------------------------------------------------------

/** Documentos pedidos no registo de um tipo de conta (lista "Tipos de documento", campo account_types). */
export function requiredDocs(cat: Catalog, accountType: string): string[] {
  return cat
    .items("document_types")
    .filter((d) => ((d.extra.account_types as string[] | undefined) ?? []).includes(accountType))
    .map((d) => d.key);
}

export interface BudgetRange {
  key: string;
  min: number;
  max: number;
}

/** Escalões de orçamento (em cêntimos). */
export function budgetRanges(cat: Catalog): BudgetRange[] {
  return cat.items("budget_ranges").map((i) => ({ key: i.key, min: Number(i.extra.min_cents), max: Number(i.extra.max_cents) }));
}

/** Multiplicadores dos acabamentos (simulador). */
export function finishFactors(cat: Catalog): Record<string, number> {
  return Object.fromEntries(cat.items("finishes").map((i) => [i.key, Number(i.extra.factor)]));
}

/** Média das estrelas de uma avaliação (scores = {"criterio": 1..5}), igual a public.review_stars. */
/** Notas de uma avaliação: { <key do critério>: 1..5 }. Os critérios exatos são verificados na BD (review_scores_guard). */
export const reviewScoresSchema = z.record(z.string().min(1).max(40), z.number().int().min(1).max(5))
  .refine((s) => Object.keys(s).length > 0 && Object.keys(s).length <= 12);
export type ReviewScores = z.infer<typeof reviewScoresSchema>;

/** Notas iniciais (5 estrelas em cada critério ativo da lista). */
export function defaultScores(cat: Catalog, list: string): ReviewScores {
  return Object.fromEntries(cat.keys(list).map((k) => [k, 5]));
}

export function reviewStars(scores: Record<string, number> | null | undefined): number {
  const v = Object.values(scores ?? {}).map(Number);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
}
