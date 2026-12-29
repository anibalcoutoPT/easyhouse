// Trabalho: regras de apresentação partilhadas pela web e pela app (a fonte de verdade é a base de dados).
import type { Catalog } from "./catalog";

/** Anos de experiência em cada ofício: botões 1-2 / 3-5 / 6-10 / 10+ (guarda-se o primeiro ano da faixa). */
export const YEAR_BANDS = [
  { id: "1-2", years: 1 },
  { id: "3-5", years: 3 },
  { id: "6-10", years: 6 },
  { id: "10+", years: 10 },
] as const;
export type YearBand = (typeof YEAR_BANDS)[number]["id"];

export function yearBand(years: number): YearBand {
  if (years >= 10) return "10+";
  if (years >= 6) return "6-10";
  if (years >= 3) return "3-5";
  return "1-2";
}

export const MAX_WORK_AREAS = 8;
export const MAX_WORK_PHOTOS = 6;
export const WORK_ABOUT_MAX = 300;
export const OFFER_NOTES_MAX = 500;
export const DRIVING_LICENCES = ["none", "b", "c", "ce"] as const;
export type DrivingLicence = (typeof DRIVING_LICENCES)[number];

/** Euros inteiros com separador de milhares (1.450 / 1,450 em inglês). */
export function euroAmount(cents: number, locale: string): string {
  const n = Math.round(cents / 100);
  const sep = locale === "en" ? "," : ".";
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
}

/** "€1.450–1.650" (o texto "brutos/mês" vem das traduções). */
export function salaryRange(minCents: number, maxCents: number, locale: string): string {
  const min = euroAmount(minCents, locale);
  return minCents === maxCents ? `€${min}` : `€${min}–${euroAmount(maxCents, locale)}`;
}

/** Data "aaaa-mm-dd" daqui a n dias (hora de Lisboa não importa para datas de início). */
export function isoDateIn(days: number, from = new Date()): string {
  const d = new Date(from.getTime() + days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

export interface CvParts {
  trades: number;
  areas: number;
  wholeDistrict: boolean;
  availableFrom: string | null;
  languages: number;
  safetyTraining: boolean;
  photos: number;
  about: string | null;
}

/** "CV 60% completo": ofícios 20, zona 15, início 10, línguas 15, sobre mim 15, fotos 15, formação 10. */
export function cvCompleteness(p: CvParts): number {
  let pct = 0;
  if (p.trades > 0) pct += 20;
  if (p.areas > 0 || p.wholeDistrict) pct += 15;
  if (p.availableFrom) pct += 10;
  if (p.languages > 0) pct += 15;
  if (p.about && p.about.trim()) pct += 15;
  if (p.photos > 0) pct += 15;
  if (p.safetyTraining) pct += 10;
  return pct;
}

export type ResponseStatus = "new" | "contact_requested" | "contact_shared" | "hired" | "not_selected" | "withdrawn";

/**
 * Estado de uma candidatura em linguagem simples (chave work.app.state.*):
 * Enviado · A empresa quer falar consigo · Contactado · Contratado (confirmar) · Contratado · Não avançou.
 */
export function responseState(status: ResponseStatus, hiredConfirmed: boolean): string {
  switch (status) {
    case "new": return "sent";
    case "contact_requested": return "contactRequested";
    case "contact_shared": return "contacted";
    case "hired": return hiredConfirmed ? "hired" : "confirmHire";
    default: return "notAdvanced";
  }
}

/**
 * Ligações oficiais, verificadas em 2026-12-29 (o URL final depois dos redirecionamentos).
 * AIMA: o certificado TLS de aima.gov.pt não foi validado pela ferramenta de verificação; confirmar à mão antes do piloto.
 */
export const OFFICIAL_LINKS = {
  finances: "https://www.portaldasfinancas.gov.pt/",
  socialSecurity: "https://www.seg-social.pt/ptss/",
  sns24: "https://www.sns24.gov.pt/",
  govPt: "https://www.gov.pt/",
  aima: "https://aima.gov.pt/",
  impicSearch: "https://www.impic.pt/impic/pt-pt/consultar/empresas-titulares-de-alvara-de-empreiteiro-de-obras-publicas",
} as const;

// Linhas devolvidas pelas funções do Trabalho (work_offer_rows, work_offer_detail) e o CV do próprio (web e app).
export interface OfferRow {
  id: string;
  kind: "employment" | "subcontract";
  trade_keys: string[];
  vacancies: number;
  concelho_id: string;
  concelho_name: string;
  district_name: string;
  start_date: string;
  contract_type: "permanent" | "fixed_term" | null;
  duration_months: number | null;
  schedule: "full_time" | "part_time" | null;
  salary_min_cents: number | null;
  salary_max_cents: number | null;
  price_mode: "fixed" | "quote" | null;
  price_value_cents: number | null;
  include_keys: string[];
  requirements: Record<string, boolean | number>;
  notes: string | null;
  published_at: string | null;
  business_id: string;
  business_name: string;
  business_kind: "company" | "self_employed";
  impic_number: string | null;
  impic_kind: "alvara" | "certificado" | null;
  verified_at: string | null;
  my_response_status: ResponseStatus | null;
}

export interface OfferDetail extends OfferRow {
  status: string;
  business_nif: string;
  business_valid: boolean;
  matches: boolean;
  my_response_id: string | null;
  my_origin: "interest" | "invite" | null;
  my_contact_shared_at: string | null;
  my_hired_at: string | null;
  my_hired_confirmed_at: string | null;
  my_response_at: string | null;
}

export interface WorkerProfile {
  user_id: string;
  display_name: string;
  available_from: string | null;
  languages: string[];
  driving_licence: "none" | "b" | "c" | "ce";
  safety_training: boolean;
  safety_training_file: string | null;
  about: string | null;
  whole_district_id: string | null;
  visible: boolean;
  consent_at: string;
  trades: { key: string; years: number }[];
  areas: string[];
  photos: { id: string; path: string; url: string | null }[];
}

export interface BusinessProfile {
  id: string;
  user_id: string;
  kind: "company" | "self_employed";
  legal_name: string;
  nif: string;
  impic_number: string | null;
  impic_kind: "alvara" | "certificado" | null;
  insurance_policy_file: string | null;
  insurance_insurer: string | null;
  insurance_valid_until: string | null;
  hq_concelho_id: string | null;
  phone: string | null;
  email: string | null;
  verification_status: "pending" | "verified" | "expired" | "rejected" | "suspended";
  verified_at: string | null;
  verification_notes: string | null;
  expires_at: string | null;
}

// Campos de uma oferta na língua de quem vê (web e app). Os nomes vêm das listas; as notas não se traduzem.
type Tr = (key: `${string}.${string}`, vars?: Record<string, string | number>) => string;

export function startLabel(t: Tr, locale: string, iso: string): string {
  const today = new Date().toISOString().slice(0, 10);
  if (iso <= today) return t("work.offer.startNow");
  return t("work.offer.startOn", { date: new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { day: "numeric", month: "long" }) });
}

export function payLabel(t: Tr, locale: string, o: Pick<OfferRow, "kind" | "salary_min_cents" | "salary_max_cents" | "price_mode" | "price_value_cents">): string {
  if (o.kind === "employment" && o.salary_min_cents && o.salary_max_cents) {
    return t("work.offer.salary", { range: salaryRange(o.salary_min_cents, o.salary_max_cents, locale) });
  }
  if (o.price_mode === "fixed" && o.price_value_cents) return t("work.offer.priceFixed", { value: `€${euroAmount(o.price_value_cents, locale)}` });
  return t("work.offer.priceQuote");
}

export function contractLabel(t: Tr, o: Pick<OfferRow, "kind" | "contract_type" | "duration_months" | "schedule">): string {
  if (o.kind === "subcontract") return t("work.offer.subcontract");
  const base = o.contract_type === "fixed_term"
    ? t("work.offer.fixedTerm", { months: o.duration_months ?? 0 })
    : t("work.offer.permanent");
  return o.schedule === "part_time" ? `${base} · ${t("work.offer.partTime")}` : base;
}

export function tradesTitle(cat: Catalog, t: Tr, o: Pick<OfferRow, "trade_keys" | "vacancies">): string {
  const names = o.trade_keys.map((k) => cat.label("trades", k)).join(", ");
  return o.vacancies > 1 ? t("work.offer.vacancies", { trade: names, n: o.vacancies }) : names;
}

/** Requisitos estruturados: "Carta de condução C", "Formação de segurança", "Experiência mínima: 3 anos". */
export function requirementLabels(cat: Catalog, t: Tr, req: Record<string, boolean | number>): string[] {
  return Object.entries(req)
    .filter(([, v]) => v !== false && v !== 0)
    .map(([k, v]) => (typeof v === "number" ? t("work.offer.reqYears", { label: cat.label("job_requirements", k), n: v }) : cat.label("job_requirements", k)));
}

/** Dados do CV enviados a work_save_profile (web e app). */
export interface ProfileForm {
  display_name: string;
  available_from: string | null;
  languages: string[];
  driving_licence: (typeof DRIVING_LICENCES)[number];
  safety_training: boolean;
  about: string | null;
  visible: boolean;
  whole_district_id: string | null;
  areas: string[];
  trades: { key: string; years: number }[];
}
