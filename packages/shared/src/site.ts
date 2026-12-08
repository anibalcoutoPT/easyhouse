// Gestão da obra e Plano Pro: regras partilhadas pela web, pela app e pelos testes.
// A fonte de verdade é a BD (work_light, is_builder_pro, is_work_writable); isto repete as regras para a interface.
import { z } from "zod";

export type WorkLight = "green" | "yellow" | "red";
export type EntryKind = "photo" | "missing_material" | "problem";
export type EntryStatus = "new" | "seen" | "resolved";
export type ExpenseKind = "material" | "labour" | "subcontract" | "equipment" | "other";
export type ChangeOrderStatus = "draft" | "sent" | "approved" | "refused";
export type SubscriptionStatus = "trial" | "active" | "past_due" | "canceled";

export const EXPENSE_KINDS: readonly ExpenseKind[] = ["material", "labour", "subcontract", "equipment", "other"];
export const ENTRY_KINDS: readonly EntryKind[] = ["photo", "missing_material", "problem"];

/** Os 20 capítulos do orçamento (quote_chapters), pela ordem da BD. Textos em build.chapter.<key>. */
export const CHAPTER_KEYS = [
  "design", "licensing", "site_safety", "earthworks", "foundations", "structure", "roof", "exterior_walls",
  "interior_walls", "transport", "windows", "electrical", "plumbing_gas", "heating_heat_pump", "renewables",
  "finishes", "kitchen_bathrooms", "landscaping", "utility_connections", "certification",
] as const;
export type ChapterKey = (typeof CHAPTER_KEYS)[number];

export function isChapterKey(v: unknown): v is ChapterKey {
  return typeof v === "string" && (CHAPTER_KEYS as readonly string[]).includes(v);
}

/** Semáforo (igual a public.work_light): verde no prazo e desvio < 5 %; amarelo atraso ≤ 7 dias ou desvio ≤ 15 %. */
export function workLight(delayDays: number, deviationPct: number): WorkLight {
  const d = delayDays || 0;
  const v = deviationPct || 0;
  if (d <= 0 && v < 5) return "green";
  if (d <= 7 && v <= 15) return "yellow";
  return "red";
}

/** A partir de que desvio por capítulo se mostra um alerta simples ("já gastou mais X %"). */
export const CHAPTER_ALERT_PCT = 5;

/** Plano: valores por omissão (a BD manda; settings.plans é editável pela Direção). */
export const PLAN_DEFAULTS = { proMonthlyCents: 2900, proTrialDays: 30, freeMaxWorks: 2, freeMaxCrew: 3 } as const;

/** Dias que faltam até uma data (arredondado para cima; 0 se já passou). */
export function daysLeft(until: string | Date | null | undefined, now: Date = new Date()): number {
  if (!until) return 0;
  const ms = new Date(until).getTime() - now.getTime();
  return ms <= 0 ? 0 : Math.ceil(ms / 86_400_000);
}

/** PIN da equipa: 6 dígitos, sem sequências óbvias (000000, 123456 só no seed de demonstração). */
export function generatePin(random: () => number = Math.random): string {
  for (;;) {
    const pin = Array.from({ length: 6 }, () => Math.floor(random() * 10)).join("");
    if (!/^(\d)\1{5}$/.test(pin) && !["123456", "654321", "012345", "543210"].includes(pin)) return pin;
  }
}

export const TEAM_CODE_RE = /^[A-Z]{3}-\d{4}$/;
export const PIN_RE = /^\d{6}$/;

/** Email técnico da conta da equipa (nunca recebe emails: domínio .invalid). */
export function crewEmail(id: string): string {
  return `w-${id}@equipa.easyhouse.invalid`;
}

// ---------------------------------------------------------------------------
// Leitura de faturas (Claude) — o JSON devolvido é validado antes de chegar ao formulário
// ---------------------------------------------------------------------------
const cents = z.number().int().min(0).max(1_000_000_000);
export const invoiceReadingSchema = z.object({
  supplier: z.string().trim().max(120).nullable(),
  supplier_nif: z.string().regex(/^\d{9}$/).nullable(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  net_cents: cents.nullable(),
  vat_cents: cents.nullable(),
  total_cents: cents.nullable(),
  chapter_key: z.enum(CHAPTER_KEYS).nullable(),
});
export type InvoiceReading = z.infer<typeof invoiceReadingSchema>;

/** Limpa o que vem do modelo: NIF com espaços, total em falta, IVA incoerente. */
export function normalizeInvoiceReading(raw: unknown): InvoiceReading | null {
  if (!raw || typeof raw !== "object") return null;
  const r = { ...(raw as Record<string, unknown>) };
  if (typeof r.supplier_nif === "string") r.supplier_nif = r.supplier_nif.replace(/\D/g, "") || null;
  if (typeof r.supplier_nif === "string" && !/^\d{9}$/.test(r.supplier_nif)) r.supplier_nif = null;
  if (!isChapterKey(r.chapter_key)) r.chapter_key = null;
  for (const k of ["net_cents", "vat_cents", "total_cents"] as const) {
    const v = r[k];
    r[k] = typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : null;
  }
  for (const k of ["supplier", "supplier_nif", "date", "net_cents", "vat_cents", "total_cents", "chapter_key"] as const) {
    if (r[k] === undefined) r[k] = null;
  }
  const parsed = invoiceReadingSchema.safeParse(r);
  if (!parsed.success) return null;
  const v = parsed.data;
  if (v.total_cents == null && v.net_cents != null && v.vat_cents != null) v.total_cents = v.net_cents + v.vat_cents;
  if (v.net_cents != null && v.vat_cents != null && v.total_cents != null && v.net_cents + v.vat_cents !== v.total_cents) {
    v.net_cents = null;
    v.vat_cents = null;
  }
  return v;
}

// ---------------------------------------------------------------------------
// Exportação CSV (Pro): separador ";" e vírgula decimal, como o Excel em PT espera; BOM para os acentos.
// ---------------------------------------------------------------------------
function csvCell(v: string | number | null | undefined): string {
  if (v == null) return "";
  let s = String(v);
  // Evita fórmulas ao abrir no Excel (=, +, -, @).
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function centsToCsv(c: number | null | undefined): string {
  if (c == null) return "";
  return (c / 100).toFixed(2).replace(".", ",");
}

export function toCsv(header: readonly string[], rows: readonly (readonly (string | number | null | undefined)[])[]): string {
  return "﻿" + [header, ...rows].map((r) => r.map(csvCell).join(";")).join("\r\n") + "\r\n";
}

/** Horas trabalhadas numa presença (0 se ainda está aberta). */
export function entryHours(startedAt: string, endedAt: string | null): number {
  if (!endedAt) return 0;
  return Math.max(0, (new Date(endedAt).getTime() - new Date(startedAt).getTime()) / 3_600_000);
}

/** Largura da barra "real" em % do maior valor do capítulo (barras horizontais HTML/CSS, sem bibliotecas). */
export function barPct(value: number, max: number): number {
  if (max <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((value / max) * 100)));
}

/** "480", "480,50", "1.234,5", "1234.50 €" → cêntimos. null se não for um valor válido. */
export function parseEurToCents(input: string): number | null {
  let s = input.replace(/[€\s]/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const cents = Math.round(Number(s) * 100);
  return Number.isFinite(cents) && cents >= 0 ? cents : null;
}
