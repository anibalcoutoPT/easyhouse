"use client";
import { useState, useTransition } from "react";
import { useT } from "@/lib/i18n-client";
import { useCatalog } from "@/lib/catalog-client";
import { useToast } from "@/components/ui/Toast";
import { chooseProposal, createQuoteRequest } from "@/app/servicos/actions";

/** Novo pedido de orçamento (oreq): o que precisa, profissão, detalhes. */
export function NewQuoteForm({ categories }: { categories: string[] }) {
  const t = useT();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const cat = useCatalog();
  const [category, setCategory] = useState(categories.includes("painter") ? "painter" : categories[0] ?? "");
  const [desc, setDesc] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const submit = () =>
    start(async () => {
      setError("");
      if (!title.trim()) {
        setError(t("services.err.quoteTitle"));
        return;
      }
      const res = await createQuoteRequest(title, category, desc);
      if (!res.ok) {
        setError(t(res.error as `${string}.${string}`));
        return;
      }
      setTitle("");
      setDesc("");
      toast(res.sent ? t(res.sent === 1 ? "services.toast.quoteSent.one" : "services.toast.quoteSent.other", { n: res.sent }) : t("services.toast.quoteNoPros"));
    });

  return (
    <div className="panel">
      <h2>{t("services.newRequest")}</h2>
      <div className="row" style={{ alignItems: "end" }}>
        <label className="f" style={{ flex: "1 1 260px" }}>
          {t("services.whatYouNeed")}
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("services.whatYouNeedPh")} />
        </label>
        <label className="f">
          {t("services.category")}
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((c) => <option key={c} value={c}>{cat.label("service_categories", c)}</option>)}
          </select>
        </label>
      </div>
      <label className="f" style={{ marginTop: 10 }}>
        {t("services.details")}
        <textarea value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={t("services.detailsPh")} />
      </label>
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn" type="button" onClick={submit} disabled={pending}>{t("tab.services.client.orcamentos")}</button>
        <span className="err" role="alert">{error}</span>
      </div>
    </div>
  );
}

/** Escolher uma proposta (oEscolher). */
export function ChooseButton({ proposalId }: { proposalId: string }) {
  const t = useT();
  const toast = useToast();
  const [pending, start] = useTransition();
  return (
    <button className="btn" type="button" disabled={pending}
      onClick={() => start(async () => {
        const res = await chooseProposal(proposalId);
        toast(res.ok ? t("services.toast.proposalChosen") : t(res.error as `${string}.${string}`));
      })}>
      {t("services.choose")}
    </button>
  );
}
