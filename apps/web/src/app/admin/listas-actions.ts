"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isAreaAdmin } from "@easyhouse/shared";
import { getAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { invalidateCatalog } from "@/lib/catalog";

// Ações do ecrã "Listas". Cada ação confirma NO SERVIDOR que quem chama é admin de uma área ou Direção;
// a BD volta a verificar se a pessoa gere aquela lista (can_manage_list), as regras de cada tipo de lista
// (catalog_items_guard: importada só de leitura, motivo obrigatório nas "Com regras", item em uso não se apaga,
// nome pt-PT obrigatório, soma das %) e escreve no audit_log, com o motivo.
// Os erros voltam como chaves de i18n (catalog.err.*, admin.err.*).

export type ListActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const uuid = z.string().uuid();
const listKey = z.string().regex(/^[a-z][a-z0-9_]*$/).max(60);
const reason = z.string().trim().max(500).optional().default("");
const labels = z.record(z.string().min(2).max(10), z.string().trim().max(200));

const errKey = (e: unknown): string => {
  const msg = typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : "";
  const hit = msg.match(/(catalog|admin)\.err\.[A-Za-z]+/);
  if (hit) return hit[0];
  if (typeof e === "object" && e && "code" in e && (e as { code: unknown }).code === "42501") return "catalog.err.forbidden";
  return "admin.err.generic";
};

async function allowed(): Promise<boolean> {
  const me = await getAccess();
  return Boolean(me && (me.access.isSuperadmin || isAreaAdmin(me.access, "build") || isAreaAdmin(me.access, "services")));
}

const done = (): { ok: true } => {
  invalidateCatalog();
  revalidatePath("/", "layout");
  return { ok: true };
};

const saveSchema = z.object({
  list: listKey,
  id: uuid.nullable(),
  labels,
  extra: z.record(z.string().max(40), z.unknown()).default({}),
  synonyms: z.array(z.string().trim().min(1).max(80)).max(40).default([]),
  parentId: uuid.nullable().default(null),
  active: z.boolean().default(true),
  reason,
});

/** Novo item ou editar um item (nome em cada língua, campos extra, sinónimos, item-pai). */
export async function saveItem(input: z.input<typeof saveSchema>): Promise<ListActionResult<{ id: string }>> {
  const p = saveSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "catalog.err.invalid" };
  if (!(await allowed())) return { ok: false, error: "catalog.err.forbidden" };
  const v = p.data;
  const clean = Object.fromEntries(Object.entries(v.labels).filter(([, s]) => s.trim() !== ""));
  if (!clean["pt-PT"]) return { ok: false, error: "catalog.err.ptRequired" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("catalog_save_item", {
    // null (e não undefined): p_id não tem valor por omissão e o PostgREST precisa do argumento para achar a função.
    p_list_key: v.list, p_id: v.id as string, p_labels: clean, p_extra: v.extra as never, p_synonyms: v.synonyms,
    p_parent_id: v.parentId as string, p_active: v.active, p_reason: v.reason,
  });
  if (error || !data) return { ok: false, error: errKey(error) };
  done();
  return { ok: true, id: data as string };
}

/** Ativar / desativar (um item em uso nunca se apaga: desativa-se). */
export async function setItemActive(id: string, active: boolean, why = ""): Promise<ListActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "catalog.err.invalid" };
  if (!(await allowed())) return { ok: false, error: "catalog.err.forbidden" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("catalog_set_active", { p_id: id, p_active: active, p_reason: why.slice(0, 500) });
  return error ? { ok: false, error: errKey(error) } : done();
}

/** Subir (-1) ou descer (+1) na ordem. */
export async function moveItem(id: string, direction: -1 | 1, why = ""): Promise<ListActionResult> {
  if (!uuid.safeParse(id).success || ![-1, 1].includes(direction)) return { ok: false, error: "catalog.err.invalid" };
  if (!(await allowed())) return { ok: false, error: "catalog.err.forbidden" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("catalog_move_item", { p_id: id, p_direction: direction, p_reason: why.slice(0, 500) });
  return error ? { ok: false, error: errKey(error) } : done();
}

/** Apagar um item que nunca foi usado. */
export async function deleteItem(id: string, why = ""): Promise<ListActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "catalog.err.invalid" };
  if (!(await allowed())) return { ok: false, error: "catalog.err.forbidden" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("catalog_delete_item", { p_id: id, p_reason: why.slice(0, 500) });
  return error ? { ok: false, error: errKey(error) } : done();
}

const extrasSchema = z.object({
  list: listKey,
  changes: z.array(z.object({ id: uuid, extra: z.record(z.string().max(40), z.unknown()) })).min(1).max(200),
  reason,
});

/** Mudar o mesmo campo em vários itens de uma vez (ex.: as % de todas as etapas, que têm de somar 100). */
export async function updateExtras(input: z.input<typeof extrasSchema>): Promise<ListActionResult> {
  const p = extrasSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "catalog.err.invalid" };
  if (!(await allowed())) return { ok: false, error: "catalog.err.forbidden" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("catalog_update_extras", {
    p_list_key: p.data.list, p_changes: p.data.changes as never, p_reason: p.data.reason,
  });
  return error ? { ok: false, error: errKey(error) } : done();
}

const suggestionSchema = z.object({
  id: uuid,
  action: z.enum(["create", "merge", "reject"]),
  itemId: uuid.nullable().default(null),
});

/** Sugestão: Criar item | Juntar a um existente (fica sinónimo) | Recusar. */
export async function handleSuggestion(input: z.input<typeof suggestionSchema>): Promise<ListActionResult> {
  const p = suggestionSchema.safeParse(input);
  if (!p.success || (p.data.action === "merge" && !p.data.itemId)) return { ok: false, error: "catalog.err.invalid" };
  if (!(await allowed())) return { ok: false, error: "catalog.err.forbidden" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("catalog_handle_suggestion", {
    p_id: p.data.id, p_action: p.data.action, p_item_id: p.data.itemId ?? undefined,
  });
  return error ? { ok: false, error: errKey(error) } : done();
}

const territorySchema = z.array(z.object({
  code: z.string().regex(/^\d{4}$/),
  district_code: z.string().regex(/^\d{2}$/),
  district: z.string().trim().min(1).max(80),
  name: z.string().trim().min(1).max(80),
  island: z.string().trim().max(80).nullable(),
})).min(1).max(1000);

/** "Importar nova versão" dos distritos e concelhos (só Direção). A pré-visualização é feita no browser. */
export async function importTerritory(rows: z.input<typeof territorySchema>): Promise<ListActionResult<{ new: number; renamed: number; deactivated: number }>> {
  const p = territorySchema.safeParse(rows);
  if (!p.success) return { ok: false, error: "catalog.err.importInvalid" };
  const me = await getAccess();
  if (!me?.access.isSuperadmin) return { ok: false, error: "catalog.err.forbidden" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("import_territory", { p_rows: p.data as never });
  if (error || !data) return { ok: false, error: errKey(error) };
  done();
  return { ok: true, ...(data as { new: number; renamed: number; deactivated: number }) };
}
