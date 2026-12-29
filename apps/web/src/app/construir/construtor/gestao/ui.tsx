"use client";
/* eslint-disable @next/next/no-img-element -- fotos privadas com URLs assinados de 30 min: o otimizador do Next não os serve */
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatEur, parseEurToCents, type InvoiceReading } from "@easyhouse/shared";
import { useCatalog } from "@/lib/catalog-client";
import { useLocale, useT } from "@/lib/i18n-client";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/Toast";
import { Modal } from "@/components/ui/Modal";
import {
  confirmExpense, createExpense, createExternalProject, deleteExpense, saveDiary, sendChangeOrder, setBudgetLine,
  setCrewActive, setCrewAssignment, setEntryStatus, setExternalStageStatus, setLabourChapter, setTodayTask, setWorkActive,
} from "@/app/construir/obra-actions";

// Componentes de cliente da gestão da obra (web). As escritas passam por server actions (RLS) ou pelas rotas
// /api/obra/* (equipa, leitura de faturas). Fotos e faturas vão direto para o Storage privado da obra.

type Res = { ok: true } | { ok: false; error: string };
const toEur = (c: number | null | undefined) => (c == null ? "" : (c / 100).toFixed(2).replace(".", ","));

function useAction() {
  const t = useT();
  const cat = useCatalog();
  const toast = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const run = (fn: () => Promise<Res>, okKey?: `${string}.${string}`, after?: () => void) => start(async () => {
    setError("");
    const r = await fn();
    if (!r.ok) return setError(t(r.error as `${string}.${string}`));
    if (okKey) toast(t(okKey));
    after?.();
    router.refresh();
  });
  return { pending, error, setError, run, t, cat };
}

async function uploadPhoto(bucket: string, workId: string, file: File): Promise<string | null> {
  const ext = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg";
  const path = `${workId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await createClient().storage.from(bucket).upload(path, file, { contentType: file.type || "image/jpeg" });
  return error ? null : path;
}

// ---------------------------------------------------------------------------
// Registar despesa: foto → leitura (Claude, Pro, com chave) → confirmar; sem chave: total, fornecedor, capítulo
// ---------------------------------------------------------------------------
export function ExpenseButton({ workId, disabled }: { workId: string; disabled?: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn bigbtn" type="button" data-testid="register-expense" disabled={disabled} onClick={() => setOpen(true)}>
        {t("site.expense.cta")}
      </button>
      {open && <ExpenseDialog workId={workId} onClose={() => setOpen(false)} />}
    </>
  );
}

function ExpenseDialog({ workId, onClose }: { workId: string; onClose: () => void }) {
  const { pending, error, setError, run, t, cat } = useAction();
  const locale = useLocale();
  const [reading, setReading] = useState(false);
  const [note, setNote] = useState<`${string}.${string}` | null>(null);
  const [path, setPath] = useState<string | null>(null);
  const [read, setRead] = useState<InvoiceReading | null>(null);
  const [f, setF] = useState({ total: "", supplier: "", nif: "", date: "", net: "", vat: "", chapter: "", kind: "material" });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    setReading(true);
    const p = await uploadPhoto("faturas-obra", workId, file);
    if (!p) {
      setReading(false);
      setNote("site.expense.uploadFailed");
      return;
    }
    setPath(p);
    const res = await fetch("/api/obra/ler-fatura", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workId, path: p }),
    }).then((r) => (r.ok ? r.json() : null)).catch(() => null) as { reading: InvoiceReading | null; reason?: string } | null;
    setReading(false);
    if (res?.reading) {
      const v = res.reading;
      setRead(v);
      setF((x) => ({
        ...x, total: toEur(v.total_cents), supplier: v.supplier ?? "", nif: v.supplier_nif ?? "", date: v.date ?? "",
        net: toEur(v.net_cents), vat: toEur(v.vat_cents), chapter: v.chapter_key ?? x.chapter,
      }));
      setNote("site.expense.readOk");
    } else setNote(res?.reason === "pro" ? "site.expense.readPro" : "site.expense.readManual");
  };

  const save = () => {
    const totalCents = parseEurToCents(f.total);
    if (!totalCents) return setError(t("site.err.value"));
    if (!f.chapter) return setError(t("site.expense.chooseChapter"));
    run(() => createExpense({
      workId, chapterKey: f.chapter, kind: f.kind, supplier: f.supplier.trim() || null,
      supplierNif: /^\d{9}$/.test(f.nif) ? f.nif : null, spentOn: /^\d{4}-\d{2}-\d{2}$/.test(f.date) ? f.date : null,
      netCents: f.net ? parseEurToCents(f.net) : null, vatCents: f.vat ? parseEurToCents(f.vat) : null,
      totalCents, receiptPath: path, source: read ? "photo" : "manual",
    }), undefined, onClose);
  };

  return (
    <Modal open onClose={onClose} closeLabel={t("common.close")} labelledBy="exp-h">
      <h2 id="exp-h">{t("site.expense.cta")}</h2>
      <label className="f">
        {t("site.expense.photo")}
        <input type="file" accept="image/*,application/pdf" capture="environment" data-testid="expense-file"
          onChange={(e) => onFile(e.target.files?.[0])} />
      </label>
      {reading && <p className="meta" role="status">{t("site.expense.reading")}</p>}
      {note && <p className={note === "site.expense.readOk" ? "note eco-tx" : "note"} data-testid="expense-note">{t(note)}</p>}
      <div className="row" style={{ alignItems: "end" }}>
        <label className="f">{t("site.expense.total")}<input data-testid="expense-total" inputMode="decimal" value={f.total} onChange={set("total")} placeholder="0,00" /></label>
        <label className="f">{t("site.expense.supplier")}<input data-testid="expense-supplier" value={f.supplier} onChange={set("supplier")} maxLength={120} /></label>
        <label className="f">{t("site.expense.chapter")}
          <select data-testid="expense-chapter" value={f.chapter} onChange={set("chapter")}>
            <option value="">{t("reg.f.choose")}</option>
            {cat.keys("quote_chapters").map((k) => <option key={k} value={k}>{cat.label("quote_chapters", k)}</option>)}
          </select>
        </label>
      </div>
      <details open={Boolean(read)}>
        <summary className="meta">{t("site.more")}</summary>
        <div className="row" style={{ alignItems: "end" }}>
          <label className="f">{t("site.expense.kind")}
            <select value={f.kind} onChange={set("kind")}>{cat.keys("cost_categories").map((k) => <option key={k} value={k}>{cat.label("cost_categories", k)}</option>)}</select>
          </label>
          <label className="f">{t("site.expense.nif")}<input data-testid="expense-nif" value={f.nif} onChange={set("nif")} maxLength={9} inputMode="numeric" /></label>
          <label className="f">{t("site.expense.date")}<input type="date" value={f.date} onChange={set("date")} /></label>
          <label className="f">{t("site.expense.net")}<input inputMode="decimal" value={f.net} onChange={set("net")} /></label>
          <label className="f">{t("site.expense.vat")}<input inputMode="decimal" value={f.vat} onChange={set("vat")} /></label>
        </div>
      </details>
      <p className="err" role="alert">{error}</p>
      <div className="row">
        <button className="btn" type="button" data-testid="expense-save" disabled={pending || reading} onClick={save}>{t("site.expense.save")}</button>
        <button className="btn ghost" type="button" onClick={onClose}>{t("common.cancel")}</button>
      </div>
      {f.total && parseEurToCents(f.total) ? <p className="meta">{formatEur(parseEurToCents(f.total)!, locale)}</p> : null}
    </Modal>
  );
}

export function ExpenseRowActions({ id, draft }: { id: string; draft: boolean }) {
  const { pending, error, run, t } = useAction();
  return (
    <span className="row">
      {draft && <button className="btn ghost" type="button" disabled={pending} onClick={() => run(() => confirmExpense(id), "site.expense.confirmed")}>{t("site.expense.confirm")}</button>}
      <button className="btn ghost" type="button" disabled={pending} onClick={() => confirm(t("site.expense.deleteAsk")) && run(() => deleteExpense(id), "site.expense.deleted")}>{t("site.expense.delete")}</button>
      <span className="err">{error}</span>
    </span>
  );
}

// ---------------------------------------------------------------------------
// Hoje na obra
// ---------------------------------------------------------------------------
export function EntryActions({ id, status }: { id: string; status: "new" | "seen" | "resolved" }) {
  const { pending, error, run, t } = useAction();
  if (status === "resolved") return null;
  return (
    <span className="row">
      {status === "new" && <button className="btn ghost" type="button" disabled={pending} onClick={() => run(() => setEntryStatus(id, "seen"), "site.today.markedSeen")}>{t("site.today.seen")}</button>}
      <button className="btn" type="button" data-testid="entry-resolve" disabled={pending} onClick={() => run(() => setEntryStatus(id, "resolved"), "site.today.markedResolved")}>{t("site.today.resolved")}</button>
      <span className="err">{error}</span>
    </span>
  );
}

export function TaskForm({ workId, task, disabled }: { workId: string; task: string; disabled?: boolean }) {
  const { pending, error, run, t, cat } = useAction();
  const [v, setV] = useState(task);
  return (
    <div className="row" style={{ alignItems: "end" }}>
      <label className="f" style={{ flex: "1 1 320px" }}>{t("site.today.task")}<input value={v} onChange={(e) => setV(e.target.value)} maxLength={200} /></label>
      <button className="btn ghost" type="button" disabled={pending || disabled} onClick={() => run(() => setTodayTask(workId, v), "site.today.taskSaved")}>{t("site.today.saveTask")}</button>
      <span className="err">{error}</span>
    </div>
  );
}

export function DiaryForm({ workId, draft, photos, urls, disabled }: {
  workId: string;
  draft: { workDone: string; who: string; problems: string; shared: boolean };
  photos: { path: string; shared: boolean }[];
  urls: Record<string, string>;
  disabled?: boolean;
}) {
  const { pending, error, run, t } = useAction();
  const [d, setD] = useState(draft);
  const [chosen, setChosen] = useState<Record<string, boolean>>(Object.fromEntries(photos.map((p) => [p.path, p.shared])));
  return (
    <div className="panel" data-testid="diary-form">
      <h2>{t("site.diary.title")}</h2>
      <label className="f">{t("site.diary.workDone")}<textarea rows={3} value={d.workDone} maxLength={2000} onChange={(e) => setD({ ...d, workDone: e.target.value })} /></label>
      <label className="f">{t("site.diary.who")}<input value={d.who} maxLength={500} onChange={(e) => setD({ ...d, who: e.target.value })} /></label>
      <label className="f">{t("site.diary.problems")}<textarea rows={2} value={d.problems} maxLength={1000} onChange={(e) => setD({ ...d, problems: e.target.value })} /></label>
      {photos.length > 0 && <p className="meta">{t("site.diary.photosToShare")}</p>}
      <div className="thumbs">
        {photos.map((p) => (
          <label key={p.path}>
            {urls[p.path] ? <img className="thumb" src={urls[p.path]} alt="" /> : <span className="thumb" />}
            <span><input type="checkbox" checked={Boolean(chosen[p.path])} onChange={(e) => setChosen({ ...chosen, [p.path]: e.target.checked })} /> {t("site.diary.photoShared")}</span>
          </label>
        ))}
      </div>
      <label className="tog"><input type="checkbox" data-testid="diary-share" checked={d.shared} onChange={(e) => setD({ ...d, shared: e.target.checked })} />{t("site.diary.share")}</label>
      <p className="note">{t("site.diary.shareNote")}</p>
      <p className="err">{error}</p>
      <button className="btn" type="button" data-testid="diary-save" disabled={pending || disabled} onClick={() => run(() => saveDiary({
        workId, workDone: d.workDone, whoPresent: d.who, problems: d.problems, shared: d.shared,
        photos: photos.map((p) => ({ path: p.path, shared: Boolean(chosen[p.path]) })),
      }), "site.diary.saved")}>{t("site.diary.save")}</button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Trabalho a mais
// ---------------------------------------------------------------------------
export function ChangeOrderForm({ workId, disabled }: { workId: string; disabled?: boolean }) {
  const { pending, error, setError, run, t, cat } = useAction();
  const [f, setF] = useState({ description: "", amount: "", days: "0", chapter: "finishes" });
  const [file, setFile] = useState<File | null>(null);
  const send = () => {
    const cents = parseEurToCents(f.amount);
    if (!f.description.trim()) return setError(t("site.extra.needDescription"));
    if (!cents) return setError(t("site.err.value"));
    run(async () => {
      const photoPath = file ? await uploadPhoto("fotos-obra", workId, file) : null;
      return sendChangeOrder({ workId, description: f.description, amountCents: cents, extraDays: Number(f.days) || 0, chapterKey: f.chapter, photoPath });
    }, "site.extra.sent", () => { setF({ description: "", amount: "", days: "0", chapter: "finishes" }); setFile(null); });
  };
  return (
    <div className="panel" data-testid="change-order-form">
      <h2>{t("site.extra.new")}</h2>
      <label className="f">{t("crew.takePhoto")}<input type="file" accept="image/*" capture="environment" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
      <label className="f">{t("site.extra.description")}<input data-testid="co-description" value={f.description} maxLength={500} placeholder={t("site.extra.descriptionHint")} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
      <div className="row" style={{ alignItems: "end" }}>
        <label className="f">{t("site.extra.amount")}<input data-testid="co-amount" inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></label>
        <label className="f">{t("site.extra.extraDays")}<input data-testid="co-days" inputMode="numeric" value={f.days} onChange={(e) => setF({ ...f, days: e.target.value.replace(/\D/g, "").slice(0, 3) })} /></label>
        <label className="f">{t("site.expense.chapter")}
          <select value={f.chapter} onChange={(e) => setF({ ...f, chapter: e.target.value })}>
            {cat.keys("quote_chapters").map((k) => <option key={k} value={k}>{cat.label("quote_chapters", k)}</option>)}
          </select>
        </label>
      </div>
      <p className="err" role="alert">{error}</p>
      <button className="btn" type="button" data-testid="co-send" disabled={pending || disabled} onClick={send}>{t("site.extra.send")}</button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Equipa
// ---------------------------------------------------------------------------
export function CrewManager({ crew, works, teamCode }: {
  crew: { id: string; name: string; lead: boolean; active: boolean; hourly_cost_cents: number; work_ids: string[] }[];
  works: { work_id: string; title: string }[];
  teamCode: string;
}) {
  const { pending, error, setError, run, t } = useAction();
  const locale = useLocale();
  const router = useRouter();
  const [shown, setShown] = useState<{ name: string; pin: string } | null>(null);
  const [limit, setLimit] = useState(false);
  const [f, setF] = useState({ name: "", lead: false, cost: "", works: works.length === 1 ? [works[0]!.work_id] : [] as string[] });

  const create = async () => {
    if (!f.name.trim()) return setError(t("site.crew.needName"));
    const cost = f.cost ? parseEurToCents(f.cost) : 0;
    if (cost === null) return setError(t("site.err.value"));
    setError("");
    const r = await fetch("/api/obra/equipa", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: f.name.trim(), lead: f.lead, hourlyCostCents: cost, workIds: f.works }),
    });
    const body = await r.json().catch(() => ({}));
    if (r.status === 402) return setLimit(true);
    if (!r.ok) return setError(t((body.error as `${string}.${string}`) ?? "site.err.generic"));
    setShown({ name: f.name.trim(), pin: body.pin });
    setF({ name: "", lead: false, cost: "", works: [] });
    router.refresh();
  };
  const reset = async (id: string, name: string) => {
    const r = await fetch(`/api/obra/equipa/${id}/pin`, { method: "POST" });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) return setError(t((body.error as `${string}.${string}`) ?? "site.err.generic"));
    setShown({ name, pin: body.pin });
  };

  return (
    <>
      <div className="panel tint">
        <p className="meta">{t("site.crew.code")}</p>
        <p className="pinbox" data-testid="team-code" style={{ fontSize: 28 }}>{teamCode}</p>
        <p className="note">{t("site.crew.codeHelp")}</p>
      </div>
      {limit && (
        <div className="panel tint pro-notice" data-testid="pro-notice">
          <b>{t("plan.err.limitCrew")}</b><p className="meta">{t("plan.notice.keep")}</p>
          <Link className="btn" href="/construir/construtor/plano">{t("plan.cta.upgrade")}</Link>
        </div>
      )}
      <div className="panel">
        <h2>{t("site.crew.add")}</h2>
        <div className="row" style={{ alignItems: "end" }}>
          <label className="f">{t("site.crew.name")}<input data-testid="crew-name" value={f.name} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label className="f">{t("site.crew.hourlyCost")}<input inputMode="decimal" value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} /></label>
          <label className="tog"><input type="checkbox" checked={f.lead} onChange={(e) => setF({ ...f, lead: e.target.checked })} />{t("site.crew.isLead")}</label>
        </div>
        <div className="row">
          {works.map((w) => (
            <button key={w.work_id} type="button" className="chip" aria-pressed={f.works.includes(w.work_id)}
              onClick={() => setF({ ...f, works: f.works.includes(w.work_id) ? f.works.filter((x) => x !== w.work_id) : [...f.works, w.work_id] })}>{w.title}</button>
          ))}
        </div>
        <p className="note">{t("site.crew.costPrivate")}</p>
        <button className="btn" type="button" data-testid="crew-create" onClick={create}>{t("site.crew.create")}</button>
        <p className="err" role="alert">{error}</p>
      </div>
      <div className="list">
        {crew.map((m) => (
          <div className="item" key={m.id} style={m.active ? undefined : { opacity: 0.6 }}>
            <div className="tx">
              <b>{m.name}</b> {m.lead && <span className="bd ver">{t("site.crew.leadBadge")}</span>} {!m.active && <span className="bd bad">{t("site.crew.inactive")}</span>}
              <div className="meta">{t("site.crew.cost", { cost: formatEur(m.hourly_cost_cents, locale) })}</div>
              {m.active && (
                <div className="row" style={{ marginTop: 6 }}>
                  {works.map((w) => (
                    <button key={w.work_id} type="button" className="chip" aria-pressed={m.work_ids.includes(w.work_id)} disabled={pending}
                      onClick={() => run(() => setCrewAssignment(m.id, w.work_id, !m.work_ids.includes(w.work_id)))}>{w.title}</button>
                  ))}
                </div>
              )}
            </div>
            <div className="row">
              {m.active && <button className="btn ghost" type="button" onClick={() => reset(m.id, m.name)}>{t("site.crew.resetPin")}</button>}
              <button className="btn ghost" type="button" disabled={pending} onClick={() => run(async () => {
                const r = await setCrewActive(m.id, !m.active);
                if (!r.ok && r.error === "plan.err.limitCrew") setLimit(true);
                return r;
              }, m.active ? "site.crew.deactivated" : "site.crew.activated")}>{t(m.active ? "site.crew.deactivate" : "site.crew.activate")}</button>
            </div>
          </div>
        ))}
      </div>
      {shown && (
        <Modal open onClose={() => setShown(null)} closeLabel={t("common.close")} labelledBy="pin-h">
          <h2 id="pin-h">{t("site.crew.pinTitle", { name: shown.name })}</h2>
          <p>{t("site.crew.pinBody")}</p>
          <p className="meta">{t("site.crew.code")}</p><p className="pinbox" style={{ fontSize: 26 }}>{teamCode}</p>
          <p className="meta">{t("crew.login.pin")}</p><p className="pinbox" data-testid="shown-pin">{shown.pin}</p>
          <p className="note">{t("site.crew.pinOnce")}</p>
          <button className="btn" type="button" onClick={() => setShown(null)}>{t("common.close")}</button>
        </Modal>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Mais: plano de custos, capítulo da mão de obra, etapas da obra externa, obra ativa
// ---------------------------------------------------------------------------
export function BudgetEditor({ workId, lines, disabled }: { workId: string; lines: { chapter_key: string; budget_cents: number }[]; disabled?: boolean }) {
  const { pending, error, run, t, cat } = useAction();
  const [v, setV] = useState<Record<string, string>>(Object.fromEntries(lines.map((l) => [l.chapter_key, toEur(l.budget_cents)])));
  return (
    <details className="panel">
      <summary><b>{t("site.summary.adjustPlan")}</b></summary>
      <p className="note">{t("site.summary.adjustNote")}</p>
      <div className="list">
        {lines.map((l) => (
          <div className="item" key={l.chapter_key}>
            <span className="tx">{cat.label("quote_chapters", l.chapter_key)}</span>
            <span className="row">
              <input inputMode="decimal" style={{ width: 120 }} value={v[l.chapter_key] ?? ""} disabled={disabled}
                onChange={(e) => setV({ ...v, [l.chapter_key]: e.target.value })} aria-label={cat.label("quote_chapters", l.chapter_key)} />
              <button className="btn ghost" type="button" disabled={pending || disabled} onClick={() => {
                const c = parseEurToCents(v[l.chapter_key] ?? "");
                if (c !== null) run(() => setBudgetLine(workId, l.chapter_key, c), "site.summary.planSaved");
              }}>{t("common.save")}</button>
            </span>
          </div>
        ))}
      </div>
      <p className="err">{error}</p>
    </details>
  );
}

export function LabourChapter({ workId, value }: { workId: string; value: string }) {
  const { pending, error, run, t, cat } = useAction();
  return (
    <label className="f" style={{ maxWidth: 320 }}>
      {t("site.labour.chapter")}
      <select value={value} disabled={pending} onChange={(e) => run(() => setLabourChapter(workId, e.target.value), "site.labour.chapterSaved")}>
        {cat.keys("quote_chapters").map((k) => <option key={k} value={k}>{cat.label("quote_chapters", k)}</option>)}
      </select>
      <span className="err">{error}</span>
    </label>
  );
}

export function StageStatus({ id, status }: { id: string; status: "pending" | "in_progress" | "done" }) {
  const { pending, error, run, t } = useAction();
  return (
    <span className="row">
      <select value={status} disabled={pending} aria-label={t("site.ext.stageStatus")}
        onChange={(e) => run(() => setExternalStageStatus(id, e.target.value as typeof status))}>
        {(["pending", "in_progress", "done"] as const).map((s) => <option key={s} value={s}>{t(`site.ext.status.${s}`)}</option>)}
      </select>
      <span className="err">{error}</span>
    </span>
  );
}

export function WorkActiveToggle({ workId, active }: { workId: string; active: boolean }) {
  const { pending, error, run, t } = useAction();
  return (
    <span className="row">
      <button className="btn ghost" type="button" disabled={pending} onClick={() => run(() => setWorkActive(workId, !active))}>
        {t(active ? "site.work.close" : "site.work.reopen")}
      </button>
      <span className="err">{error}</span>
    </span>
  );
}

export function ExternalProjectForm() {
  const { pending, error, setError, t } = useAction();
  const router = useRouter();
  const [f, setF] = useState({ name: "", client: "", address: "", municipality: "", value: "", start: "", due: "" });
  const [stages, setStages] = useState([
    { name: t("site.ext.defaultStage1"), pct: "20", end: "" },
    { name: t("site.ext.defaultStage2"), pct: "40", end: "" },
    { name: t("site.ext.defaultStage3"), pct: "30", end: "" },
    { name: t("site.ext.defaultStage4"), pct: "10", end: "" },
  ]);
  const [busy, start] = useTransition();
  const total = stages.reduce((a, s) => a + (Number(s.pct) || 0), 0);
  const submit = () => start(async () => {
    const valueCents = parseEurToCents(f.value);
    if (!f.name.trim()) return setError(t("site.ext.needName"));
    if (!valueCents) return setError(t("site.err.value"));
    if (total !== 100) return setError(t("site.err.stagesPct"));
    const r = await createExternalProject({
      name: f.name, clientName: f.client, address: f.address, municipality: f.municipality, valueCents,
      startsOn: f.start || null, dueOn: f.due || null,
      stages: stages.map((s) => ({ name: s.name, pct: Number(s.pct) || 0, plannedEndOn: s.end || null })),
    });
    if (!r.ok) return setError(t(r.error as `${string}.${string}`));
    router.push(`/construir/construtor/gestao/${r.workId}`);
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="panel" data-testid="external-form">
      <div className="row" style={{ alignItems: "end" }}>
        <label className="f" style={{ flex: "1 1 280px" }}>{t("site.ext.name")}<input data-testid="ext-name" value={f.name} onChange={set("name")} maxLength={120} /></label>
        <label className="f">{t("site.ext.client")}<input value={f.client} onChange={set("client")} maxLength={120} /></label>
      </div>
      <div className="row" style={{ alignItems: "end" }}>
        <label className="f" style={{ flex: "1 1 280px" }}>{t("site.ext.address")}<input value={f.address} onChange={set("address")} maxLength={200} /></label>
        <label className="f">{t("site.ext.municipality")}<input value={f.municipality} onChange={set("municipality")} maxLength={80} /></label>
      </div>
      <div className="row" style={{ alignItems: "end" }}>
        <label className="f">{t("site.ext.value")}<input data-testid="ext-value" inputMode="decimal" value={f.value} onChange={set("value")} /></label>
        <label className="f">{t("site.ext.start")}<input type="date" value={f.start} onChange={set("start")} /></label>
        <label className="f">{t("site.ext.due")}<input type="date" value={f.due} onChange={set("due")} /></label>
      </div>
      <h2 style={{ marginTop: 16 }}>{t("site.ext.stages")}</h2>
      {stages.map((s, i) => (
        <div className="row" key={i} style={{ alignItems: "end" }}>
          <label className="f" style={{ flex: "1 1 240px" }}>{t("site.ext.stageName", { n: i + 1 })}
            <input value={s.name} maxLength={80} onChange={(e) => setStages(stages.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} /></label>
          <label className="f">%<input inputMode="numeric" style={{ width: 70 }} value={s.pct} onChange={(e) => setStages(stages.map((x, j) => (j === i ? { ...x, pct: e.target.value.replace(/\D/g, "") } : x)))} /></label>
          <label className="f">{t("site.ext.stageEnd")}<input type="date" value={s.end} onChange={(e) => setStages(stages.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)))} /></label>
          {stages.length > 1 && <button className="btn ghost" type="button" onClick={() => setStages(stages.filter((_, j) => j !== i))}>{t("site.ext.removeStage")}</button>}
        </div>
      ))}
      <div className="row">
        <button className="btn ghost" type="button" onClick={() => setStages([...stages, { name: "", pct: "0", end: "" }])}>{t("site.ext.addStage")}</button>
        <span className={total === 100 ? "meta" : "meta warn-tx"}>{t("site.ext.total", { pct: total })}</span>
      </div>
      <p className="err" role="alert">{error}</p>
      <button className="btn" type="button" data-testid="ext-create" disabled={busy || pending} onClick={submit}>{t("site.ext.create")}</button>
    </div>
  );
}
