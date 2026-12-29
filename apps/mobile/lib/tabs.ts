import type { Href } from "expo-router";
import { AREA_SLUG, preferredArea, roleIn, tabsFor, type Access, type Area, type Role, type TabDef } from "@easyhouse/shared";

// Separadores da app = os da web (packages/shared/tabs.ts) marcados ✓ na coluna App do doc 08.
// O Assistente IA (Etapa 8) aparece com "Em breve".
const APP_TABS: Partial<Record<`${Area}.${Role}`, readonly string[]>> = {
  "build.family": ["inicio", "construtores", "simulador", "orcamentos", "obra", "documentos", "mediadora", "assistente"],
  "build.mediator": ["familias", "mensagens", "agenda", "obras"],
  "build.builder": ["painel", "gestao", "plano"],
  "build.site_worker": ["hoje"],
  "build.inspector": ["vistorias", "relatorios", "obras"],
  "services.client": ["procurar", "urgencia", "servicos", "orcamentos", "manutencao"],
  "services.professional": ["agenda", "pedidos", "perfil", "ganhos"],
  "work.worker": ["ofertas", "candidaturas", "cv", "legal"],
  "work.self_employed": ["ofertas", "candidaturas", "cv", "legal"],
};

/** Quantos separadores cabem na barra inferior; os restantes vão para "Mais". */
export const BAR_SLOTS = 5;

/** `asRole`: separadores de outro papel da área (Trabalho: empresa com CV usa os de quem procura trabalho). */
export function appTabs(access: Access, area: Area, asRole?: Role): TabDef[] {
  const role = asRole ?? roleIn(access, area);
  if (!role) return [];
  const ids = APP_TABS[`${area}.${role}`] ?? [];
  return tabsFor(area, role, access.isSuperadmin).filter((t) => ids.includes(t.id));
}

export function areaFromSlug(slug: string | undefined): Area | null {
  if (slug === AREA_SLUG.build) return "build";
  if (slug === AREA_SLUG.services) return "services";
  if (slug === AREA_SLUG.work) return "work";
  return null;
}

/**
 * Ecrã inicial depois do login:
 *  - sem papel nenhum → /estado (conta em validação, recusada, ou sem acesso);
 *  - só administração → /backoffice (o backoffice é só na web);
 *  - senão, primeiro separador do papel na área preferida (Construir, se tiver).
 */
export function landingHref(access: Access, lastArea?: Area | null): Href {
  if (access.roles.length === 0 && !access.isSuperadmin) return "/estado";
  const area = preferredArea(
    { ...access, roles: access.roles.filter((r) => appTabs(access, r.area).length > 0) },
    lastArea,
  );
  if (!area) return "/backoffice";
  return appTabs(access, area)[0]!.href as Href;
}
