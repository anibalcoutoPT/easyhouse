// Registo de contas (regHTML / RTYPES / RDOCS / RCHK do protótipo).
// Os textos estão em packages/i18n: reg.type.<tipo>.*, reg.doc.<doc>, reg.check.<item>, reg.err.<código>.
import type { Area, Role } from "./access";
import type { IconName } from "./tabs";

export const ACCOUNT_TYPES = ["client", "family", "professional", "builder", "inspector"] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const ACCOUNT_REQUEST_STATUSES = ["pending", "info", "approved", "rejected"] as const;
export type AccountRequestStatus = (typeof ACCOUNT_REQUEST_STATUSES)[number];

export interface AccountTypeInfo {
  area: Area;
  role: Role;
  icon: IconName;
  /** Cliente e Família recebem o papel na hora; os outros esperam pela validação. */
  auto: boolean;
}

export const ACCOUNT_TYPE_INFO: Record<AccountType, AccountTypeInfo> = {
  client: { area: "services", role: "client", icon: "home", auto: true },
  family: { area: "build", role: "family", icon: "build", auto: true },
  professional: { area: "services", role: "professional", icon: "wrench", auto: false },
  builder: { area: "build", role: "builder", icon: "users", auto: false },
  inspector: { area: "build", role: "inspector", icon: "check", auto: false },
};

export function isAccountType(v: unknown): v is AccountType {
  return typeof v === "string" && (ACCOUNT_TYPES as readonly string[]).includes(v);
}

/** Documentos pedidos por tipo de conta (RDOCS). */
export const ACCOUNT_DOCS: Record<AccountType, readonly string[]> = {
  professional: ["id_document", "liability_insurance"],
  builder: ["impic_licence", "liability_insurance"],
  inspector: ["professional_card", "professional_liability_insurance"],
  client: [],
  family: [],
};

/** Pontos que a administração confirma antes de aprovar (RCHK). */
export const ACCOUNT_CHECKLIST: Record<AccountType, readonly string[]> = {
  professional: ["identity", "tax_activity", "liability_insurance", "profession_matches"],
  builder: ["impic_valid", "impic_class", "company_nif", "liability_insurance"],
  inspector: ["order_active", "no_builder_link", "professional_liability_insurance"],
  client: ["contacts_confirmed"],
  family: ["contacts_confirmed"],
};

export const DISTRICTS = [
  "Aveiro", "Beja", "Braga", "Bragança", "Castelo Branco", "Coimbra", "Évora", "Faro", "Guarda", "Leiria",
  "Lisboa", "Portalegre", "Porto", "Santarém", "Setúbal", "Viana do Castelo", "Vila Real", "Viseu", "Açores", "Madeira",
] as const;

/** Profissões de Serviços (CATS do protótipo). Texto em i18n: profession.<id>. */
export const PROFESSIONS = [
  "plumber", "electrician", "carpenter", "painter", "mason", "locksmith",
  "hvac", "glazier", "drains", "cleaning", "gardening", "handyman",
] as const;

export const LAND_OPTIONS = ["yes", "no", "negotiating"] as const;
export const LICENCE_CLASSES = ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

export const DOC_MAX_BYTES = 10 * 1024 * 1024;
export const DOC_MIME_TYPES = ["application/pdf", "image/jpeg", "image/png"] as const;
export const REGISTRATION_BUCKET = "documentos-registo";

export type RegErrorCode =
  | "type" | "name" | "email" | "phone" | "password" | "terms" | "licence" | "district" | "file";

export interface RegistrationInput {
  type: string;
  name: string;
  email: string;
  phone: string;
  district: string;
  password: string;
  terms: boolean;
  /** Campos do tipo de conta (profissão, NIF, alvará…). */
  extra: Record<string, string>;
}

export interface RegistrationData {
  type: AccountType;
  name: string;
  email: string;
  phone: string;
  district: string;
  password: string;
  extra: Record<string, string>;
}

/** Campos extra aceites por tipo (o resto é ignorado). */
export const EXTRA_FIELDS: Record<AccountType, readonly string[]> = {
  professional: ["profession", "nif", "years", "activity"],
  builder: ["company", "nif", "licence", "licenceClass"],
  inspector: ["order", "nif"],
  family: ["municipality", "land"],
  client: ["municipality"],
};

/** Mesmas regras e mesma ordem de regSubmit() no protótipo. */
export function validateRegistration(
  input: RegistrationInput,
): { ok: true; data: RegistrationData } | { ok: false; error: RegErrorCode } {
  if (!isAccountType(input.type)) return { ok: false, error: "type" };
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const phone = input.phone.trim();
  if (!name) return { ok: false, error: "name" };
  if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, error: "email" };
  if (phone.replace(/\D/g, "").length < 9) return { ok: false, error: "phone" };
  if (!(DISTRICTS as readonly string[]).includes(input.district)) return { ok: false, error: "district" };
  if (input.password.length < 8) return { ok: false, error: "password" };
  if (!input.terms) return { ok: false, error: "terms" };
  const extra: Record<string, string> = {};
  for (const k of EXTRA_FIELDS[input.type]) {
    const v = (input.extra[k] ?? "").trim();
    if (v) extra[k] = v.slice(0, 200);
  }
  if (input.type === "builder" && !extra.licence) return { ok: false, error: "licence" };
  return { ok: true, data: { type: input.type, name, email, phone, district: input.district, password: input.password, extra } };
}
