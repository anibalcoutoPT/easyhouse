/* eslint-disable @next/next/no-img-element -- fotos privadas com URLs assinados de 30 min: o otimizador do Next não os serve */
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatEur } from "@easyhouse/shared";
import { getCatalog } from "@/lib/catalog";
import { getLocale, getT, type T } from "@/lib/i18n";
import { fdate } from "@/lib/build/labels";
import {
  getBudgetVsActual, getChangeOrders, getExpenses, getExternalStages, getLabour, getMyPlan, getMyWorks, getToday,
  signedUrls, type MyWork,
} from "@/lib/site/data";
import { BudgetBars, ChapterAlert, MoneyStats, ProNotice, WorkStatus } from "@/components/site/bits";
import { EmptyState } from "@/components/ui/EmptyState";
import { ChangeOrderList, DiaryList } from "@/components/site/lists";
import {
  BudgetEditor, ChangeOrderForm, DiaryForm, EntryActions, ExpenseButton, ExpenseRowActions, LabourChapter, StageStatus,
  TaskForm, WorkActiveToggle,
} from "../ui";

// /construir/construtor/gestao/<obra>?v=… — a obra (ecrã 7): Resumo (orçamentado vs real) e, em "Mais",
// Hoje na obra, Despesas, Mão de obra, Trabalhos a mais e Diário. Só o construtor dono da obra entra aqui
// (my_works() só devolve as suas; o RLS das tabelas de custos confirma).
const VIEWS = ["resumo", "hoje", "despesas", "mao-de-obra", "extra", "diario"] as const;
type View = (typeof VIEWS)[number];
type SP = { v?: string; cap?: string; tipo?: string; estado?: string };

export default async function Page({ params, searchParams }: { params: Promise<{ obra: string }>; searchParams: Promise<SP> }) {
  const [{ obra }, sp, t, locale, works, plan] = await Promise.all([params, searchParams, getT(), getLocale(), getMyWorks(), getMyPlan()]);
  const w = works.find((x) => x.work_id === obra);
  if (!w) notFound();
  const view: View = (VIEWS as readonly string[]).includes(sp.v ?? "") ? (sp.v as View) : "resumo";
  const base = `/construir/construtor/gestao/${w.work_id}`;
  const views = VIEWS.filter((v) => v !== "extra" || w.kind === "easyhouse");

  return (
    <>
      <p className="meta"><Link href="/construir/construtor/gestao">{t("tab.build.builder.gestao")}</Link></p>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div>
          <h1 data-testid="work-title">{w.title}</h1>
          <p className="meta">{w.municipality ? `${w.municipality} · ` : ""}{t(`site.kind.${w.kind}`)}</p>
        </div>
        <ExpenseButton workId={w.work_id} disabled={!w.writable} />
      </div>
      <WorkStatus w={w} t={t} />
      {!w.writable && <div style={{ marginTop: 12 }}><ProNotice message={t("plan.notice.readOnlyWork")} t={t} /></div>}
      <nav className="views" aria-label={t("site.more")} style={{ marginTop: 14 }}>
        {views.map((v) => (
          <Link key={v} href={v === "resumo" ? base : `${base}?v=${v}`} aria-current={v === view ? "page" : undefined} data-testid={`view-${v}`}>
            {t(`site.view.${v}`)}
          </Link>
        ))}
      </nav>
      {view === "resumo" && <Summary w={w} t={t} locale={locale} />}
      {view === "hoje" && <Today w={w} t={t} locale={locale} />}
      {view === "despesas" && <Expenses w={w} t={t} locale={locale} sp={sp} pro={Boolean(plan?.is_pro)} />}
      {view === "mao-de-obra" && <Labour w={w} t={t} locale={locale} />}
      {view === "extra" && <Extras w={w} t={t} locale={locale} />}
      {view === "diario" && <Diary w={w} t={t} />}
    </>
  );
}

type P = { w: MyWork; t: T; locale: string };

async function Summary({ w, t, locale }: P) {
  const cat = await getCatalog();
  const [lines, stages] = await Promise.all([
    getBudgetVsActual(w.work_id),
    w.external_project_id ? getExternalStages(w.external_project_id) : Promise.resolve([]),
  ]);
  return (
    <>
      <MoneyStats w={w} t={t} locale={locale} />
      <ChapterAlert w={w} t={t} cat={cat} />
      <div className="panel">
        <h2>{t("site.summary.budgetVsActual")}</h2>
        <p className="meta">{t("site.summary.contract", { value: formatEur(w.contract_cents, locale) })}</p>
        <BudgetBars lines={lines} t={t} cat={cat} locale={locale} />
      </div>
      <BudgetEditor workId={w.work_id} lines={lines} disabled={!w.writable} />
      {stages.length > 0 && (
        <div className="panel">
          <h2>{t("site.ext.stages")}</h2>
          <div className="list">
            {stages.map((s) => (
              <div className="item" key={s.id}>
                <span className="tx"><b>{s.name}</b> <span className="meta">{s.pct}%{s.planned_end_on ? ` · ${fdate(s.planned_end_on)}` : ""}</span></span>
                <StageStatus id={s.id} status={s.status} />
              </div>
            ))}
          </div>
        </div>
      )}
      {w.kind === "external" && <WorkActiveToggle workId={w.work_id} active={w.active} />}
    </>
  );
}

async function Today({ w, t, locale }: P) {
  const { entries, times, diary, urls } = await getToday(w.work_id);
  const photos = entries.filter((e) => e.photo_path).map((e) => ({ path: e.photo_path!, shared: diary?.site_diary_photos.find((p) => p.photo_path === e.photo_path)?.shared ?? e.kind === "photo" }));
  const time = (iso: string) => new Date(iso).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Lisbon" });
  const draft = {
    workDone: diary?.work_done ?? entries.filter((e) => e.kind === "photo" && e.body).map((e) => e.body).join("\n"),
    who: diary?.who_present ?? [...new Set(times.map((x) => x.name))].join(", "),
    problems: diary?.problems ?? entries.filter((e) => e.kind !== "photo" && e.status !== "resolved").map((e) => e.body).filter(Boolean).join("\n"),
    shared: diary?.shared_with_family ?? true,
  };
  return (
    <>
      <div className="panel">
        <TaskForm workId={w.work_id} task={w.today_task ?? ""} disabled={!w.writable} />
      </div>
      <div className="two">
        <div className="panel">
          <h2>{t("site.today.attendance")}</h2>
          {times.length === 0 ? <p className="meta">{t("site.today.noAttendance")}</p> : (
            <div className="list">
              {times.map((x) => (
                <div className="item" key={x.id}>
                  <span className="tx"><b>{x.name}</b></span>
                  <span className="meta">{time(x.started_at)} – {x.ended_at ? time(x.ended_at) : t("site.today.stillHere")}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="panel">
          <h2>{t("site.today.title")}</h2>
          {entries.length === 0 ? <p className="meta">{t("site.today.noEntries")}</p> : (
            <div className="list">
              {entries.map((e) => (
                <div className="item entry" key={e.id} data-testid={`entry-${e.kind}`}>
                  {e.photo_path && urls[e.photo_path] ? <img src={urls[e.photo_path]} alt="" /> : <span />}
                  <div className="tx">
                    <div className="row">
                      <span className={e.kind === "problem" ? "bd bad" : e.kind === "missing_material" ? "bd warn" : "bd"}>{t(`crew.kind.${e.kind}`)}</span>
                      <span className="bd">{t(`site.entryStatus.${e.status}`)}</span>
                    </div>
                    {e.body && <p>{e.body}</p>}
                    <p className="meta">{e.author_name} · {time(e.happened_at)}</p>
                    <EntryActions id={e.id} status={e.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      {diary?.shared_with_family && <p className="bd eco" style={{ display: "inline-block", marginBottom: 12 }}>{t("site.diary.sharedBadge")}</p>}
      <DiaryForm workId={w.work_id} draft={draft} photos={photos} urls={urls} disabled={!w.writable} />
    </>
  );
}

async function Expenses({ w, t, locale, sp, pro }: P & { sp: SP; pro: boolean }) {
  const list = await getExpenses(w.work_id, { chapter: sp.cap, kind: sp.tipo, status: sp.estado });
  const cat = await getCatalog();
  const receipts = await signedUrls("faturas-obra", list.map((e) => e.receipt_path));
  const total = list.reduce((a, e) => a + e.total_cents, 0);
  const qs = new URLSearchParams({ obra: w.work_id, ...(sp.cap ? { cap: sp.cap } : {}), ...(sp.tipo ? { tipo: sp.tipo } : {}), ...(sp.estado ? { estado: sp.estado } : {}) });
  return (
    <>
      <form className="row" method="get" style={{ alignItems: "end", marginBottom: 14 }}>
        <input type="hidden" name="v" value="despesas" />
        <label className="f">{t("site.expense.chapter")}
          <select name="cap" defaultValue={sp.cap ?? ""}><option value="">{t("site.filter.all")}</option>{cat.keys("quote_chapters").map((k) => <option key={k} value={k}>{cat.label("quote_chapters", k)}</option>)}</select>
        </label>
        <label className="f">{t("site.expense.kind")}
          <select name="tipo" defaultValue={sp.tipo ?? ""}><option value="">{t("site.filter.all")}</option>{cat.keys("cost_categories").map((k) => <option key={k} value={k}>{cat.label("cost_categories", k)}</option>)}</select>
        </label>
        <label className="f">{t("site.expense.status")}
          <select name="estado" defaultValue={sp.estado ?? ""}>
            <option value="">{t("site.filter.all")}</option>
            <option value="draft">{t("site.expenseStatus.draft")}</option>
            <option value="confirmed">{t("site.expenseStatus.confirmed")}</option>
          </select>
        </label>
        <button className="btn ghost" type="submit">{t("site.filter.apply")}</button>
        {pro
          ? <a className="btn ghost" href={`/api/obra/despesas?${qs}`} data-testid="export-csv">{t("site.expense.csv")}</a>
          : <span className="note">{t("site.expense.csvPro")} <Link href="/construir/construtor/plano">{t("plan.cta.upgrade")}</Link></span>}
      </form>
      <p className="meta">{t("site.expense.count", { n: list.length, total: formatEur(total, locale) })}</p>
      {list.length === 0 ? <EmptyState icon="doc" title={t("site.expense.none")} /> : (
        <div className="list" data-testid="expense-list">
          {list.map((e) => (
            <div className="item" key={e.id}>
              <div className="tx">
                <b>{e.supplier ?? t("site.expense.noSupplier")}</b> {e.status === "draft" && <span className="bd warn">{t("site.expenseStatus.draft")}</span>}
                <div className="meta">
                  {fdate(e.spent_on)} · {cat.label("quote_chapters", e.chapter_key)} · {cat.label("cost_categories", e.kind)}
                  {e.supplier_nif ? ` · NIF ${e.supplier_nif}` : ""}
                  {e.receipt_path && receipts[e.receipt_path] ? <> · <a href={receipts[e.receipt_path]} target="_blank" rel="noreferrer">{t("site.expense.receipt")}</a></> : null}
                </div>
              </div>
              <b>{formatEur(e.total_cents, locale)}</b>
              {w.writable && <ExpenseRowActions id={e.id} draft={e.status === "draft"} />}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

async function Labour({ w, t, locale }: P) {
  const rows = await getLabour(w.work_id);
  const cat = await getCatalog();
  const people = new Map<string, { hours: number; cost: number }>();
  for (const r of rows) {
    const p = people.get(r.name) ?? { hours: 0, cost: 0 };
    people.set(r.name, { hours: p.hours + r.hours, cost: p.cost + r.cost_cents });
  }
  const hrs = (h: number) => h.toLocaleString(locale, { maximumFractionDigits: 1 });
  return (
    <>
      <LabourChapter workId={w.work_id} value={(await labourChapterOf(w.work_id)) ?? "structure"} />
      <p className="note">{t("site.labour.note")}</p>
      <div className="stats" style={{ marginTop: 12 }}>
        {[...people].map(([name, p]) => (
          <div className="stat" key={name}><b>{hrs(p.hours)} h</b><span>{name} · {formatEur(p.cost, locale)}</span></div>
        ))}
      </div>
      {rows.length === 0 ? <EmptyState icon="user" title={t("site.labour.none")} /> : (
        <div className="list">
          {rows.map((r) => (
            <div className="item" key={r.id}>
              <span className="tx"><b>{r.name}</b> <span className="meta">{fdate(r.day)} · {cat.label("quote_chapters", r.chapter_key)}</span></span>
              <span className="meta">{r.ended_at ? `${hrs(r.hours)} h` : t("site.today.stillHere")}</span>
              <b>{formatEur(r.cost_cents, locale)}</b>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

async function labourChapterOf(workId: string): Promise<string | null> {
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  const { data } = await supabase.from("site_works").select("labour_chapter_key").eq("id", workId).maybeSingle();
  return (data?.labour_chapter_key as string | null) ?? null;
}

async function Extras({ w, t, locale }: P) {
  const cat = await getCatalog();
  const { items, urls } = await getChangeOrders(w.work_id);
  return (
    <>
      <p className="sub">{t("site.extra.lead")}</p>
      <ChangeOrderForm workId={w.work_id} disabled={!w.writable} />
      <ChangeOrderList items={items} urls={urls} t={t} cat={cat} locale={locale} />
    </>
  );
}

function Diary({ w, t }: { w: MyWork; t: T }) {
  return <DiaryList workId={w.work_id} t={t} showPrivate />;
}
