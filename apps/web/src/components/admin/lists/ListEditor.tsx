"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatEur, PT, type Labels } from "@easyhouse/shared";
import { useLocale, useT } from "@/lib/i18n-client";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import type { AdminItem, AdminListDetail, AdminSuggestion, ExtraField, Option } from "@/lib/admin/catalog";
import { deleteItem, handleSuggestion, moveItem, saveItem, setItemActive, updateExtras, type ListActionResult } from "@/app/admin/listas-actions";

// Mockup 12: tabela dos itens (ordem, nome pt-PT, campos, traduções "8 de 10", em uso, ativo), painel de edição,
// confirmação com motivo nas listas "Com regras" e sugestões dos utilizadores. As regras são impostas na BD;
// aqui só se pergunta o que a BD vai exigir (o motivo) e se mostram os erros (catalog.err.*).

type Lang = { key: string; label: string };
type Run = (fn: (reason: string) => Promise<ListActionResult>, ok?: string, after?: () => void) => void;

const errText = (t: ReturnType<typeof useT>, e: string) => t(e as `${string}.${string}`);

/** Executa uma ação; nas listas "Com regras" pede primeiro a confirmação e o motivo. */
function useRunner(rules: boolean) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [ask, setAsk] = useState<{ fn: (reason: string) => Promise<ListActionResult>; ok?: string; after?: () => void } | null>(null);

  const exec = (fn: (reason: string) => Promise<ListActionResult>, reason: string, ok?: string, after?: () => void) =>
    start(async () => {
      setError("");
      const res = await fn(reason);
      if (!res.ok) return setError(errText(t, res.error));
      setAsk(null);
      after?.();
      if (ok) toast(ok);
      router.refresh();
    });

  const run: Run = (fn, ok, after) => (rules ? (setError(""), setAsk({ fn, ok, after })) : exec(fn, "", ok, after));
  const modal = ask && <ReasonModal pending={pending} error={error} onClose={() => setAsk(null)} onConfirm={(r) => exec(ask.fn, r, ask.ok, ask.after)} />;
  return { run, pending, error: ask ? "" : error, setError, modal };
}

function ReasonModal({ pending, error, onClose, onConfirm }: { pending: boolean; error: string; onClose: () => void; onConfirm: (reason: string) => void }) {
  const t = useT();
  const [reason, setReason] = useState("");
  return (
    <Modal open onClose={onClose} closeLabel={t("common.close")} labelledBy="rules-title">
      <h1 id="rules-title">{t("admin.lists.rules.title")}</h1>
      <p className="sub">{t("admin.lists.rules.body")}</p>
      <label className="f">{t("admin.lists.rules.reason")}
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} data-testid="rules-reason" />
      </label>
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn" type="button" disabled={pending || !reason.trim()} data-testid="rules-confirm"
          onClick={() => onConfirm(reason.trim())}>{t("admin.lists.rules.confirm")}</button>
        <button className="btn ghost" type="button" onClick={onClose}>{t("common.cancel")}</button>
        <span className="err" role="alert">{error}</span>
      </div>
    </Modal>
  );
}

/** Valor de um campo extra, para a tabela. */
function extraText(f: ExtraField, v: unknown, refs: AdminListDetail["refs"], locale: string): string {
  if (v == null || v === "") return "";
  switch (f.type) {
    case "cents": return formatEur(Number(v), locale);
    case "boolean": return v ? "✓" : "–";
    case "enum_multi": return (v as string[]).join(", ");
    case "ref": return refs[f.list ?? ""]?.find((o) => o.key === v)?.label ?? String(v);
    case "text_i18n": return (v as Labels)[PT] ?? "";
    default: return String(v);
  }
}

export function ListEditor({ detail, langs }: { detail: AdminListDetail; langs: Lang[] }) {
  const t = useT();
  const locale = useLocale();
  const { list, items, parents, refs } = detail;
  const rules = list.kind === "rules";
  const { run, pending, error, modal } = useRunner(rules);
  const [editing, setEditing] = useState<AdminItem | "new" | null>(null);
  const [sumOpen, setSumOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<AdminItem | null>(null);
  const shown = list.extra_fields.filter((f) => f.type !== "text_i18n");
  const parentName = (id: string | null) => parents.find((p) => p.id === id)?.label ?? "";
  const sumField = list.sum_rule ? list.extra_fields.find((f) => f.key === list.sum_rule!.field) : undefined;
  const locked = (i: AdminItem) => list.key === "ui_languages" && i.key === PT;

  return (
    <>
      <div className="row" style={{ marginBottom: 10 }}>
        <button className="btn" type="button" onClick={() => setEditing("new")} data-testid="list-new">{t("admin.lists.newItem")}</button>
        {sumField && (
          <button className="btn ghost" type="button" onClick={() => setSumOpen(true)} data-testid="list-sum">
            {t("admin.lists.sum.edit", { field: sumField.label })}
          </button>
        )}
        <span className="err" role="alert">{error}</span>
      </div>
      <div className="scroll">
        <table data-testid="list-items">
          <thead>
            <tr>
              <th>{t("admin.lists.col.order")}</th>
              <th>{t("admin.lists.col.name")}</th>
              {list.parent_list_key && <th>{t("admin.lists.col.parent")}</th>}
              {shown.map((f) => <th key={f.key}>{f.label}</th>)}
              <th>{t("admin.lists.col.translations")}</th>
              <th>{t("admin.lists.col.inUse")}</th>
              <th>{t("admin.lists.col.active")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {items.map((i, n) => {
              const name = i.labels[PT] ?? i.key;
              const done = langs.filter((l) => (i.labels[l.key] ?? "").trim()).length;
              return (
                <tr key={i.id} data-testid="list-item" data-key={i.key} style={i.active ? undefined : { opacity: 0.6 }}>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <button className="btn ghost" type="button" disabled={pending || n === 0} aria-label={t("admin.lists.up", { name })}
                      onClick={() => run((r) => moveItem(i.id, -1, r))}>↑</button>{" "}
                    <button className="btn ghost" type="button" disabled={pending || n === items.length - 1} aria-label={t("admin.lists.down", { name })}
                      onClick={() => run((r) => moveItem(i.id, 1, r))}>↓</button>
                  </td>
                  <td><b>{name}</b>{!i.active && <> <span className="bd">{t("admin.lists.inactive")}</span></>}<br /><span className="meta">{i.key}</span></td>
                  {list.parent_list_key && <td>{parentName(i.parent_id)}</td>}
                  {shown.map((f) => <td key={f.key}>{extraText(f, i.extra[f.key], refs, locale)}</td>)}
                  <td><span className={done < langs.length ? "bd warn" : "bd eco"} data-testid="list-translations">{t("admin.lists.translations", { n: done, total: langs.length })}</span></td>
                  <td>{i.uses > 0 ? <span className="bd ver">{t("admin.lists.uses", { n: i.uses })}</span> : <span className="meta">{t("admin.lists.unused")}</span>}</td>
                  <td>
                    <label className="tog" title={locked(i) ? t("admin.lists.lockedPt") : undefined}>
                      <input type="checkbox" checked={i.active} disabled={pending || locked(i)} aria-label={t("admin.lists.activeAria", { name })}
                        data-testid="list-active" onChange={(e) => { const on = e.target.checked; run((r) => setItemActive(i.id, on, r)); }} />
                    </label>
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <button className="btn ghost" type="button" onClick={() => setEditing(i)} data-testid="list-edit">{t("admin.lists.edit")}</button>
                    {i.uses === 0
                      ? <button className="btn ghost" type="button" onClick={() => setConfirmDelete(i)}>{t("admin.lists.delete")}</button>
                      : <span className="meta" title={t("admin.lists.inUseHint")}> </span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editing && (
        <ItemModal item={editing === "new" ? null : editing} detail={detail} langs={langs} run={run} pending={pending} serverError={error}
          onClose={() => setEditing(null)} />
      )}
      {sumOpen && sumField && list.sum_rule && (
        <SumModal items={items.filter((i) => i.active)} field={sumField} total={list.sum_rule.total} listKey={list.key} run={run}
          pending={pending} serverError={error} onClose={() => setSumOpen(false)} />
      )}
      {confirmDelete && (
        <Modal open onClose={() => setConfirmDelete(null)} closeLabel={t("common.close")} labelledBy="del-title">
          <h1 id="del-title">{t("admin.lists.delete")}</h1>
          <p>{t("admin.lists.deleteConfirm", { name: confirmDelete.labels[PT] ?? confirmDelete.key })}</p>
          <div className="row">
            <button className="btn" type="button" disabled={pending}
              onClick={() => { const id = confirmDelete.id; setConfirmDelete(null); run((r) => deleteItem(id, r), t("admin.lists.toast.deleted")); }}>
              {t("admin.lists.delete")}
            </button>
            <button className="btn ghost" type="button" onClick={() => setConfirmDelete(null)}>{t("common.cancel")}</button>
          </div>
        </Modal>
      )}
      {modal}
    </>
  );
}

/** Painel de edição: pt-PT, um campo por língua ativa ("Em falta"), campos extra, sinónimos, item-pai. */
function ItemModal({ item, detail, langs, run, pending, serverError, onClose }: {
  item: AdminItem | null; detail: AdminListDetail; langs: Lang[]; run: Run; pending: boolean; serverError: string; onClose: () => void;
}) {
  const t = useT();
  const { list, parents, refs } = detail;
  const [labels, setLabels] = useState<Labels>(item?.labels ?? {});
  const [extra, setExtra] = useState<Record<string, unknown>>(item?.extra ?? {});
  const [synonyms, setSynonyms] = useState((item?.synonyms ?? []).join("\n"));
  const [parentId, setParentId] = useState(item?.parent_id ?? parents[0]?.id ?? "");
  const [error, setError] = useState("");
  const others = langs.filter((l) => l.key !== PT);
  const setX = (k: string, v: unknown) => setExtra((x) => ({ ...x, [k]: v }));
  const sumKey = list.sum_rule?.field;

  const submit = () => {
    if (!(labels[PT] ?? "").trim()) return setError(t("catalog.err.ptRequired"));
    // Na soma obrigatória, um item novo entra com 0 (as % mudam-se todas juntas em "Editar … de todos").
    const ex = sumKey && !item ? { ...extra, [sumKey]: 0 } : extra;
    run((reason) => saveItem({
      list: list.key, id: item?.id ?? null, labels, extra: ex,
      synonyms: list.allow_synonyms ? synonyms.split("\n").map((s) => s.trim()).filter(Boolean) : item?.synonyms ?? [],
      parentId: list.parent_list_key ? parentId || null : null, active: item?.active ?? true, reason,
    }), t("admin.lists.toast.saved"), onClose);
  };

  return (
    <Modal open onClose={onClose} closeLabel={t("common.close")} labelledBy="item-title">
      <h1 id="item-title">{item ? t("admin.lists.editTitle", { name: item.labels[PT] ?? item.key }) : t("admin.lists.newTitle")}</h1>
      {item && <p className="meta">{t("admin.lists.f.key", { key: item.key })}</p>}
      <label className="f">{t("admin.lists.f.pt")}
        <input type="text" value={labels[PT] ?? ""} maxLength={200} required data-testid="item-pt"
          onChange={(e) => setLabels({ ...labels, [PT]: e.target.value })} />
      </label>
      {others.map((l) => (
        <label className="f" key={l.key}>
          <span>{t("admin.lists.f.lang", { lang: l.label })} {!(labels[l.key] ?? "").trim() && <span className="bd warn">{t("admin.lists.f.missing")}</span>}</span>
          <input type="text" value={labels[l.key] ?? ""} maxLength={200} placeholder={t("admin.lists.f.missing")} lang={l.key}
            onChange={(e) => setLabels({ ...labels, [l.key]: e.target.value })} />
        </label>
      ))}
      {list.parent_list_key && (
        <label className="f">{t("admin.lists.f.parent")}
          <select value={parentId} onChange={(e) => setParentId(e.target.value)}>
            {parents.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </label>
      )}
      {list.extra_fields.length > 0 && <h2 style={{ marginTop: 14 }}>{t("admin.lists.f.extra")}</h2>}
      {list.extra_fields.map((f) => (
        <ExtraInput key={f.key} f={f} value={extra[f.key]} onChange={(v) => setX(f.key, v)} refs={refs} langs={langs}
          disabled={f.key === sumKey} />
      ))}
      {list.allow_synonyms && (
        <label className="f">{t("admin.lists.f.synonyms")}
          <textarea value={synonyms} onChange={(e) => setSynonyms(e.target.value)} rows={4} />
        </label>
      )}
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn" type="button" disabled={pending} onClick={submit} data-testid="item-save">{t("admin.lists.save")}</button>
        <button className="btn ghost" type="button" onClick={onClose}>{t("common.cancel")}</button>
        <span className="err" role="alert">{error || serverError}</span>
      </div>
    </Modal>
  );
}

function ExtraInput({ f, value, onChange, refs, langs, disabled }: {
  f: ExtraField; value: unknown; onChange: (v: unknown) => void; refs: AdminListDetail["refs"]; langs: Lang[]; disabled?: boolean;
}) {
  const t = useT();
  const num = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));
  switch (f.type) {
    case "number":
    case "integer":
      return (
        <label className="f">{f.label}
          <input type="number" step={f.type === "integer" ? 1 : "any"} min={f.min} max={f.max} disabled={disabled}
            value={value == null ? "" : String(value)} onChange={(e) => onChange(num(e.target.value))} />
        </label>
      );
    case "cents":
      return (
        <label className="f">{t("admin.lists.f.cents", { label: f.label })}
          <input type="number" step="0.01" min={0} value={value == null ? "" : String(Number(value) / 100)}
            onChange={(e) => { const v = num(e.target.value); onChange(v == null ? null : Math.round(v * 100)); }} />
        </label>
      );
    case "text":
      return (
        <label className="f">{f.label}
          <input type="text" maxLength={500} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} />
        </label>
      );
    case "text_i18n": {
      const v = (value ?? {}) as Labels;
      return (
        <>
          {langs.map((l) => (
            <label className="f" key={l.key}>
              <span>{t("admin.lists.f.langOf", { label: f.label, lang: l.label })} {l.key !== PT && !(v[l.key] ?? "").trim() && <span className="bd warn">{t("admin.lists.f.missing")}</span>}</span>
              <input type="text" maxLength={500} lang={l.key} value={v[l.key] ?? ""}
                onChange={(e) => { const next = { ...v, [l.key]: e.target.value }; if (!next[l.key]) delete next[l.key]; onChange(next); }} />
            </label>
          ))}
        </>
      );
    }
    case "boolean":
      return <label className="tog"><input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />{f.label}</label>;
    case "enum":
      return (
        <label className="f">{f.label}
          <select value={String(value ?? "")} onChange={(e) => onChange(e.target.value || null)}>
            <option value="" />
            {(f.options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        </label>
      );
    case "enum_multi": {
      const v = (value ?? []) as string[];
      return (
        <fieldset className="f">
          <legend>{f.label}</legend>
          {(f.options ?? []).map((o) => (
            <label className="tog" key={o}>
              <input type="checkbox" checked={v.includes(o)} onChange={(e) => onChange(e.target.checked ? [...v, o] : v.filter((x) => x !== o))} />{o}
            </label>
          ))}
        </fieldset>
      );
    }
    case "ref":
      return (
        <label className="f">{f.label}
          <select value={String(value ?? "")} onChange={(e) => onChange(e.target.value || null)}>
            <option value="" />
            {(refs[f.list ?? ""] ?? []).map((o: Option) => <option key={o.id} value={o.key}>{o.label}</option>)}
          </select>
        </label>
      );
  }
}

/** Mudar o campo da soma obrigatória (ex.: % das etapas) em todos os itens ativos de uma vez. */
function SumModal({ items, field, total, listKey, run, pending, serverError, onClose }: {
  items: AdminItem[]; field: ExtraField; total: number; listKey: string; run: Run; pending: boolean; serverError: string; onClose: () => void;
}) {
  const t = useT();
  const [v, setV] = useState<Record<string, string>>(Object.fromEntries(items.map((i) => [i.id, String(i.extra[field.key] ?? 0)])));
  const sum = items.reduce((a, i) => a + (Number(v[i.id]) || 0), 0);
  return (
    <Modal open onClose={onClose} closeLabel={t("common.close")} labelledBy="sum-title">
      <h1 id="sum-title">{t("admin.lists.sum.edit", { field: field.label })}</h1>
      <p className="sub">{t("admin.lists.sum.must", { total })}</p>
      <div className="rate">
        {items.map((i) => (
          <label key={i.id} style={{ display: "contents" }}>
            <span>{i.labels[PT] ?? i.key}</span>
            <input type="number" min={field.min} max={field.max} step={1} value={v[i.id] ?? ""} style={{ width: 90 }}
              data-testid="sum-input" onChange={(e) => setV({ ...v, [i.id]: e.target.value })} />
          </label>
        ))}
      </div>
      <p className={sum === total ? "meta" : "err"} data-testid="sum-total">{t("admin.lists.sum.total", { sum, total })}</p>
      <div className="row">
        <button className="btn" type="button" disabled={pending || sum !== total} data-testid="sum-save"
          onClick={() => run((reason) => updateExtras({
            list: listKey, reason,
            changes: items.map((i) => ({ id: i.id, extra: { ...i.extra, [field.key]: Number(v[i.id]) || 0 } })),
          }), t("admin.lists.toast.saved"), onClose)}>
          {t("admin.lists.save")}
        </button>
        <button className="btn ghost" type="button" onClick={onClose}>{t("common.cancel")}</button>
        <span className="err" role="alert">{serverError}</span>
      </div>
    </Modal>
  );
}

/** Sugestões (ex.: Ofícios): n.º de pedidos + Criar item | Juntar a um existente (sinónimo) | Recusar. */
export function Suggestions({ suggestions, items }: { suggestions: AdminSuggestion[]; items: AdminItem[] }) {
  const t = useT();
  const { run, pending, error } = useRunner(false);
  const [merge, setMerge] = useState<Record<string, string>>({});
  const active = items.filter((i) => i.active);
  if (!suggestions.length) return <p className="meta">{t("admin.lists.sugg.none")}</p>;
  return (
    <div className="list" data-testid="list-suggestions">
      {suggestions.map((s) => (
        <div className="item" key={s.id} data-testid="list-suggestion">
          <span className="tx"><b>{s.text}</b><br /><span className="meta">{t("admin.lists.sugg.times", { n: s.times_requested, lang: s.lang })}</span></span>
          <div className="row">
            <button className="btn" type="button" disabled={pending}
              onClick={() => run(() => handleSuggestion({ id: s.id, action: "create" }), t("admin.lists.toast.suggestion"))}>{t("admin.lists.sugg.create")}</button>
            <label className="f" style={{ margin: 0 }}>
              <span className="sr-only">{t("admin.lists.sugg.mergeInto")}</span>
              <select value={merge[s.id] ?? ""} onChange={(e) => setMerge({ ...merge, [s.id]: e.target.value })} aria-label={t("admin.lists.sugg.mergeInto")}>
                <option value="">{t("admin.lists.sugg.mergeInto")}</option>
                {active.map((i) => <option key={i.id} value={i.id}>{i.labels[PT] ?? i.key}</option>)}
              </select>
            </label>
            <button className="btn ghost" type="button" disabled={pending || !merge[s.id]}
              onClick={() => run(() => handleSuggestion({ id: s.id, action: "merge", itemId: merge[s.id] }), t("admin.lists.toast.suggestion"))}>{t("admin.lists.sugg.merge")}</button>
            <button className="btn ghost" type="button" disabled={pending}
              onClick={() => run(() => handleSuggestion({ id: s.id, action: "reject" }), t("admin.lists.toast.suggestion"))}>{t("admin.lists.sugg.reject")}</button>
          </div>
        </div>
      ))}
      <span className="err" role="alert">{error}</span>
    </div>
  );
}
