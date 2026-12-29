import "server-only";
import { PT, type Labels } from "@easyhouse/shared";
import { createClient } from "@/lib/supabase/server";

// Dados do ecrã "Listas" do backoffice (mockup 12). Tudo é lido com a sessão de quem está a ver:
// o RLS e as funções (catalog_admin_lists, catalog_usage) só mostram as listas que a pessoa gere;
// a Direção vê todas. A escrita está em app/admin/listas-actions.ts.

export type ListArea = "comuns" | "construir" | "servicos" | "gestao_obra" | "trabalho";
export type ListKind = "editable" | "rules" | "imported";
export type OwnerRole = "superadmin" | "build_admin" | "services_admin";

export const LIST_AREAS: ListArea[] = ["comuns", "construir", "servicos", "gestao_obra", "trabalho"];

export interface AdminListSummary {
  key: string;
  area: ListArea;
  name_pt: string;
  kind: ListKind;
  items: number;
  open_suggestions: number;
}

export interface ExtraField {
  key: string;
  type: "number" | "integer" | "cents" | "text" | "text_i18n" | "boolean" | "enum" | "enum_multi" | "ref";
  label: string;
  required?: boolean;
  min?: number;
  max?: number;
  options?: string[];
  list?: string;
}

export interface AdminList {
  key: string;
  area: ListArea;
  name_pt: string;
  description_pt: string;
  kind: ListKind;
  owner_role: OwnerRole;
  extra_fields: ExtraField[];
  allow_synonyms: boolean;
  allow_suggestions: boolean;
  parent_list_key: string | null;
  used_by: string[];
  sum_rule: { field: string; total: number } | null;
}

export interface AdminItem {
  id: string;
  key: string;
  labels: Labels;
  extra: Record<string, unknown>;
  synonyms: string[];
  parent_id: string | null;
  sort_order: number;
  active: boolean;
  uses: number;
}

export interface AdminSuggestion { id: string; text: string; lang: string; times_requested: number; last_requested_at: string }

/** Linha de uma lista importada (distritos ou concelhos), só de leitura. */
export interface TerritoryRow { code: string; name: string; district: string; island: string | null; active: boolean }

export interface Option { id: string; key: string; label: string }

export interface AdminListDetail {
  list: AdminList;
  items: AdminItem[];
  suggestions: AdminSuggestion[];
  /** Itens da lista-pai (ex.: as etapas, para os pontos de vistoria). */
  parents: Option[];
  /** Itens das listas referidas pelos campos extra "ref" (key → opções). */
  refs: Record<string, Option[]>;
  territory: TerritoryRow[];
}

/** Coluna da esquerda: as listas que a pessoa gere, com contagens. */
export async function listAdminLists(): Promise<AdminListSummary[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("catalog_admin_lists");
  return ((data ?? []) as AdminListSummary[]).map((l) => ({ ...l, items: Number(l.items), open_suggestions: Number(l.open_suggestions) }));
}

const options = (rows: { id: string; key: string; labels: Labels }[]): Option[] =>
  rows.map((r) => ({ id: r.id, key: r.key, label: r.labels[PT] ?? r.key }));

/** Uma lista, com os itens (ativos e inativos), o n.º de usos de cada um e as sugestões em aberto. */
export async function getAdminList(key: string): Promise<AdminListDetail | null> {
  const supabase = await createClient();
  const { data: list } = await supabase
    .from("catalog_lists")
    .select("key, area, name_pt, description_pt, kind, owner_role, extra_fields, allow_synonyms, allow_suggestions, parent_list_key, used_by, sum_rule")
    .eq("key", key)
    .maybeSingle();
  if (!list) return null;
  const l = list as unknown as AdminList;

  if (l.kind === "imported") {
    const [{ data: districts }, { data: munis }] = await Promise.all([
      supabase.from("districts").select("code, name, active").order("sort_order"),
      key === "municipalities"
        ? supabase.from("municipalities").select("code, district_code, name, island, active").order("code")
        : Promise.resolve({ data: [] as { code: string; district_code: string; name: string; island: string | null; active: boolean }[] }),
    ]);
    const dname = new Map((districts ?? []).map((d) => [d.code, d.name]));
    const territory: TerritoryRow[] = key === "municipalities"
      ? (munis ?? []).map((m) => ({ code: m.code, name: m.name, district: dname.get(m.district_code) ?? m.district_code, island: m.island, active: m.active }))
      : (districts ?? []).map((d) => ({ code: d.code, name: d.name, district: "", island: null, active: d.active }));
    return { list: l, items: [], suggestions: [], parents: [], refs: {}, territory };
  }

  const refLists = [...new Set(l.extra_fields.filter((f) => f.type === "ref" && f.list).map((f) => f.list!))];
  const [{ data: items }, { data: usage }, { data: suggestions }, { data: parents }, ...refRows] = await Promise.all([
    supabase.from("catalog_items").select("id, key, labels, extra, synonyms, parent_id, sort_order, active").eq("list_key", key).order("sort_order").order("key"),
    supabase.rpc("catalog_usage", { p_list_key: key }),
    l.allow_suggestions
      ? supabase.from("catalog_suggestions").select("id, text, lang, times_requested, last_requested_at").eq("list_key", key).eq("status", "open")
          .order("times_requested", { ascending: false })
      : Promise.resolve({ data: [] as AdminSuggestion[] }),
    l.parent_list_key
      ? supabase.from("catalog_items").select("id, key, labels").eq("list_key", l.parent_list_key).order("sort_order")
      : Promise.resolve({ data: [] as { id: string; key: string; labels: Labels }[] }),
    ...refLists.map((r) => supabase.from("catalog_items").select("id, key, labels").eq("list_key", r).order("sort_order")),
  ]);
  const uses = new Map(((usage ?? []) as { item_id: string; uses: number }[]).map((u) => [u.item_id, Number(u.uses)]));
  return {
    list: l,
    items: ((items ?? []) as Omit<AdminItem, "uses">[]).map((i) => ({ ...i, uses: uses.get(i.id) ?? 0 })),
    suggestions: (suggestions ?? []) as AdminSuggestion[],
    parents: options((parents ?? []) as { id: string; key: string; labels: Labels }[]),
    refs: Object.fromEntries(refLists.map((r, i) => [r, options((refRows[i]?.data ?? []) as { id: string; key: string; labels: Labels }[])])),
    territory: [],
  };
}

/** Línguas ativas da interface (para "8 de 10" e um campo por língua no painel de edição). */
export async function getActiveLanguages(): Promise<{ key: string; label: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("catalog_items").select("key, labels, extra").eq("list_key", "ui_languages").eq("active", true).order("sort_order");
  return (data ?? []).map((l) => ({ key: l.key, label: String((l.extra as { native_name?: string })?.native_name ?? (l.labels as Labels)[PT] ?? l.key) }));
}
