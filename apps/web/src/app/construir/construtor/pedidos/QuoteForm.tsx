"use client";
import { useState, useTransition } from "react";
import { defaultChapterState, quoteTotal, suggestedChapterCents, type QuoteLineState } from "@easyhouse/shared";
import { useLocale, useT } from "@/lib/i18n-client";
import { eur } from "@/lib/build/labels";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { submitQuote } from "@/app/construir/actions";
import { useCatalog } from "@/lib/catalog-client";

// orcForm(p): classificar os 20 capítulos (Incluído / Não incluído / Opcional) com valor, e o prazo.
// O total mostrado é só uma pré-visualização: a BD volta a calculá-lo.
export function QuoteForm({ request, chapters, suggestM2Cents }: {
  request: { id: string; ref: string; title: string; area: number };
  chapters: { key: string; share: number; sort: number }[];
  suggestM2Cents: number;
}) {
  const t = useT();
  const cat = useCatalog();
  const locale = useLocale();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState(() => chapters.map((c) => ({
    key: c.key,
    state: defaultChapterState(c.sort) as QuoteLineState | "",
    value: String(suggestedChapterCents(request.area, suggestM2Cents, c.share) / 100),
  })));
  const [weeks, setWeeks] = useState("22");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const set = (i: number, patch: Partial<(typeof rows)[number]>) => setRows(rows.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  const preview = quoteTotal(rows.filter((r) => r.state).map((r) => ({ chapter_key: r.key, state: r.state as QuoteLineState, amount_cents: Math.round((Number(r.value) || 0) * 100) })));

  const send = () => start(async () => {
    setError("");
    if (rows.some((r) => !r.state)) return setError(t("build.err.unclassified"));
    const res = await submitQuote({
      requestId: request.id,
      weeks: Number(weeks) || 22,
      lines: rows.map((r) => ({ chapter_key: r.key, state: r.state as QuoteLineState, amountEur: Number(r.value) || 0 })),
    });
    if (!res.ok) return setError(t(res.error as `${string}.${string}`));
    setOpen(false);
    toast(t("build.toast.quoteSent"));
  });

  return (
    <>
      <button className="btn" type="button" onClick={() => setOpen(true)}>{t("build.received.makeQuote")}</button>
      {open && (
        <Modal open onClose={() => setOpen(false)} closeLabel={t("common.close")} labelledBy={`qf-${request.id}`}>
          <h1 id={`qf-${request.id}`}>{t("build.quoteForm.title")}</h1>
          <p className="sub">{t("build.quoteForm.sub", { ref: request.ref, title: request.title })}</p>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">{t("build.chapter")}</th>
                  <th scope="col">{t("build.state")}</th>
                  <th scope="col" className="n">{t("build.amountEur")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const name = cat.label("quote_chapters", r.key);
                  return (
                    <tr key={r.key}>
                      <td>{name}</td>
                      <td>
                        <select className="qsel" aria-label={t("build.quoteForm.stateOf", { chapter: name })} value={r.state}
                          onChange={(e) => set(i, { state: e.target.value as QuoteLineState | "" })}>
                          <option value="">{t("build.quoteForm.choose")}</option>
                          <option value="included">{t("build.lineState.included")}</option>
                          <option value="excluded">{t("build.lineState.excluded")}</option>
                          <option value="optional">{t("build.lineState.optional")}</option>
                        </select>
                      </td>
                      <td className="n">
                        <input className="qval" type="number" min={0} step={10} aria-label={t("build.quoteForm.amountOf", { chapter: name })}
                          value={r.value} disabled={r.state === "excluded"} onChange={(e) => set(i, { value: e.target.value })} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="row" style={{ marginTop: 12, alignItems: "end" }}>
            <label className="f">
              {t("build.quoteForm.weeks")}
              <input type="number" min={1} max={260} value={weeks} onChange={(e) => setWeeks(e.target.value)} />
            </label>
            <span className="meta">{t("build.quoteForm.total", { total: eur(preview, locale) })}</span>
            <button className="btn" type="button" disabled={pending} onClick={send}>{t("build.quoteForm.send")}</button>
            <span className="err" role="alert">{error}</span>
          </div>
        </Modal>
      )}
    </>
  );
}
