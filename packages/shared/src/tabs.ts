// Separadores de cada papel (TABS do protótipo) com as rotas do docs/08-ecras-do-prototipo.md.
// A web e a app usam esta lista; os textos vêm de packages/i18n (chave `labelKey`).
import type { Access, Area, Role } from "./access";

export type IconName =
  | "back" | "home" | "search" | "calc" | "doc" | "build" | "folder" | "chat" | "spark" | "users"
  | "inbox" | "cal" | "chart" | "check" | "shield" | "alert" | "euro" | "star" | "key" | "leaf"
  | "user" | "lock" | "wrench" | "out" | "globe";

export interface TabDef {
  /** Último segmento da rota; também identifica o contador (badge). */
  id: string;
  href: string;
  icon: IconName;
  labelKey: `tab.${string}`;
  /** Só Direção (SUPER_ONLY do protótipo: receita e acessos). */
  superOnly?: boolean;
}

export const AREA_SLUG: Record<Area, string> = { build: "construir", services: "servicos", work: "trabalho" };

/** Segmento da rota de cada papel (o admin vive em /admin/<area>). */
export const ROLE_SLUG: Record<Area, Partial<Record<Role, string>>> = {
  build: { family: "familia", mediator: "mediadora", builder: "construtor", inspector: "fiscal", site_worker: "equipa" },
  services: { client: "cliente", professional: "profissional" },
  // Quem procura trabalho e quem trabalha por conta própria usam os mesmos ecrãs (o segundo vê também subempreitadas).
  work: { worker: "procuro", self_employed: "procuro", business: "recrutar" },
};

export function roleFromSlug(area: Area, slug: string): Role | null {
  const hit = Object.entries(ROLE_SLUG[area]).find(([, s]) => s === slug);
  return hit ? (hit[0] as Role) : null;
}

const tab = (area: Area, role: string, id: string, icon: IconName, href?: string, superOnly?: boolean): TabDef => ({
  id,
  icon,
  href: href ?? (role === "admin" ? `/admin/${AREA_SLUG[area]}/${id}` : `/${AREA_SLUG[area]}/${ROLE_SLUG[area][role as Role]}/${id}`),
  labelKey: `tab.${area}.${role}.${id}`,
  ...(superOnly ? { superOnly } : {}),
});

// Trabalho: os separadores de quem procura trabalho (iguais para "por conta própria"; a rota é /trabalho/procuro/...).
function WORKER_TABS(role: "worker" | "self_employed"): TabDef[] {
  return [
    tab("work", role, "ofertas", "search"),
    tab("work", role, "candidaturas", "inbox"),
    tab("work", role, "cv", "user"),
    tab("work", role, "profissional", "key"),
    tab("work", role, "legal", "shield"),
  ].map((x) => ({ ...x, labelKey: `tab.work.worker.${x.id}` as const }));
}

export const TABS: Record<`${Area}.${string}`, TabDef[]> = {
  "build.family": [
    tab("build", "family", "inicio", "home"),
    tab("build", "family", "construtores", "search"),
    tab("build", "family", "simulador", "calc"),
    tab("build", "family", "orcamentos", "doc"),
    tab("build", "family", "obra", "build"),
    tab("build", "family", "documentos", "folder"),
    tab("build", "family", "mediadora", "chat"),
    tab("build", "family", "assistente", "spark"),
  ],
  "build.mediator": [
    tab("build", "mediator", "familias", "users"),
    tab("build", "mediator", "mensagens", "inbox"),
    tab("build", "mediator", "agenda", "cal"),
    tab("build", "mediator", "obras", "build"),
  ],
  "build.builder": [
    tab("build", "builder", "painel", "chart"),
    tab("build", "builder", "gestao", "build"),
    tab("build", "builder", "pedidos", "inbox"),
    tab("build", "builder", "perfil", "user"),
    tab("build", "builder", "ofertas-eco", "leaf"),
    tab("build", "builder", "plano", "star"),
  ],
  // Equipa de obra: um só ecrã (a obra de hoje).
  "build.site_worker": [tab("build", "site_worker", "hoje", "build")],
  "build.inspector": [
    tab("build", "inspector", "vistorias", "check"),
    tab("build", "inspector", "relatorios", "doc"),
    tab("build", "inspector", "obras", "build"),
  ],
  "build.admin": [
    tab("build", "admin", "novas-contas", "users"),
    tab("build", "admin", "verificacao", "shield"),
    tab("build", "admin", "eco", "leaf"),
    tab("build", "admin", "casos", "alert"),
    tab("build", "admin", "obras", "build"),
    tab("build", "admin", "moderacao", "star"),
    tab("build", "admin", "metricas", "chart"),
    tab("build", "admin", "listas", "folder"),
    tab("build", "admin", "trabalho", "users"),
    tab("build", "admin", "receita", "euro", "/admin/direcao/receita-construir", true),
    tab("build", "admin", "acessos", "key", "/admin/acessos", true),
  ],
  "services.client": [
    tab("services", "client", "procurar", "home"),
    tab("services", "client", "urgencia", "alert"),
    tab("services", "client", "servicos", "cal"),
    tab("services", "client", "orcamentos", "doc"),
    tab("services", "client", "manutencao", "wrench"),
  ],
  "services.professional": [
    tab("services", "professional", "agenda", "cal"),
    tab("services", "professional", "pedidos", "inbox"),
    tab("services", "professional", "perfil", "user"),
    tab("services", "professional", "ganhos", "euro"),
  ],
  "work.worker": WORKER_TABS("worker"),
  "work.self_employed": WORKER_TABS("self_employed"),
  "work.business": [
    tab("work", "business", "ofertas", "inbox"),
    tab("work", "business", "nova", "doc"),
    tab("work", "business", "perfil", "shield"),
  ],
  "services.admin": [
    tab("services", "admin", "novas-contas", "users"),
    tab("services", "admin", "verificacao", "shield"),
    tab("services", "admin", "reclamacoes", "alert"),
    tab("services", "admin", "metricas", "chart"),
    tab("services", "admin", "listas", "folder"),
    tab("services", "admin", "receita", "euro", "/admin/direcao/receita-servicos", true),
    tab("services", "admin", "acessos", "key", "/admin/acessos", true),
  ],
};

/** Separadores visíveis para este papel (esconde os de Direção a quem não é Direção). */
export function tabsFor(area: Area, role: Role, isSuperadmin: boolean): TabDef[] {
  return (TABS[`${area}.${role}`] ?? []).filter((t) => !t.superOnly || isSuperadmin);
}

/** Área preferida: a última usada, se tiver acesso; senão Construir; senão Serviços. */
export function preferredArea(access: Access, lastArea?: string | null): Area | null {
  const has = (a: Area) => access.roles.some((r) => r.area === a);
  if ((lastArea === "build" || lastArea === "services" || lastArea === "work") && has(lastArea)) return lastArea;
  if (has("build")) return "build";
  if (has("services")) return "services";
  if (has("work")) return "work";
  return null;
}

/** Primeiro separador do papel do utilizador numa área (destino depois do login). */
export function firstTabHref(access: Access, area: Area): string | null {
  const role = access.roles.find((r) => r.area === area)?.role;
  if (!role) return null;
  return tabsFor(area, role, access.isSuperadmin)[0]?.href ?? null;
}
