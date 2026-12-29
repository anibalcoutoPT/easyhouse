"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n-client";
import { useToast } from "@/components/ui/Toast";
import type { TerritoryRow } from "@/lib/admin/catalog";
import { importTerritory } from "@/app/admin/listas-actions";

// "Importar nova versão" (só Direção): lê o CSV da CAOP no browser, mostra o que muda em relação à versão atual
// e só depois aplica (import_territory, que nunca apaga: o que deixa de vir fica inativo; tudo no audit_log).

type Row = { code: string; district_code: string; district: string; name: string; island: string | null };

/** CSV "codigo;codigo_distrito;distrito;concelho;ilha" (linhas com # e a linha de cabeçalho são ignoradas). */
export function parseTerritoryCsv(text: string): { rows: Row[] } | { badLine: number } {
  const rows: Row[] = [];
  const lines = text.replace(/^﻿/, "").split(/\r?\n/);
  for (let n = 0; n < lines.length; n++) {
    const line = lines[n]!.trim();
    if (!line || line.startsWith("#") || /^codigo;/i.test(line)) continue;
    const [code, dcode, district, name, island] = line.split(";").map((s) => s.trim());
    if (!/^\d{4}$/.test(code ?? "") || !/^\d{2}$/.test(dcode ?? "") || !district || !name) return { badLine: n + 1 };
    rows.push({ code: code!, district_code: dcode!, district, name, island: island || null });
  }
  return rows.length ? { rows } : { badLine: 1 };
}

export function ImportTerritory({ current }: { current: TerritoryRow[] }) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");

  const byCode = new Map(current.map((c) => [c.code, c]));
  const codes = new Set(rows?.map((r) => r.code));
  const diff = rows && {
    added: rows.filter((r) => !byCode.has(r.code)),
    renamed: rows.filter((r) => { const c = byCode.get(r.code); return c && (c.name !== r.name || c.district !== r.district); }),
    off: current.filter((c) => c.active && !codes.has(c.code)),
  };

  return (
    <div className="panel" style={{ marginTop: 16 }} data-testid="territory-import">
      <h2>{t("admin.lists.import.title")}</h2>
      <p className="meta">{t("admin.lists.import.sub")}</p>
      <label className="f">{t("admin.lists.import.file")}
        <input type="file" accept=".csv,text/csv" data-testid="territory-file"
          onChange={async (e) => {
            setError(""); setRows(null);
            const file = e.target.files?.[0];
            if (!file) return;
            const parsed = parseTerritoryCsv(await file.text());
            if ("badLine" in parsed) return setError(t("admin.lists.import.bad", { line: parsed.badLine }));
            setRows(parsed.rows);
          }} />
      </label>
      {diff && (
        <>
          <p><b>{t("admin.lists.import.rows", { n: rows!.length })}</b></p>
          {diff.added.length + diff.renamed.length + diff.off.length === 0 ? <p className="meta">{t("admin.lists.import.same")}</p> : (
            <ul data-testid="territory-diff">
              <li>{t("admin.lists.import.new", { n: diff.added.length })}{diff.added.length ? `: ${diff.added.slice(0, 10).map((r) => r.name).join(", ")}` : ""}</li>
              <li>{t("admin.lists.import.renamed", { n: diff.renamed.length })}{diff.renamed.length ? `: ${diff.renamed.slice(0, 10).map((r) => `${byCode.get(r.code)?.name} → ${r.name}`).join(", ")}` : ""}</li>
              <li>{t("admin.lists.import.off", { n: diff.off.length })}{diff.off.length ? `: ${diff.off.slice(0, 10).map((r) => r.name).join(", ")}` : ""}</li>
            </ul>
          )}
          <button className="btn" type="button" disabled={pending} data-testid="territory-apply"
            onClick={() => start(async () => {
              const res = await importTerritory(rows!);
              if (!res.ok) return setError(t(res.error as `${string}.${string}`));
              setRows(null);
              toast(t("admin.lists.import.done", { new: res.new, renamed: res.renamed, deactivated: res.deactivated }));
              router.refresh();
            })}>
            {t("admin.lists.import.apply")}
          </button>
        </>
      )}
      <span className="err" role="alert">{error}</span>
    </div>
  );
}
