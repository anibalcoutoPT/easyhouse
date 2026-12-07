import "server-only";
import { firstTabHref, preferredArea, AREA_SLUG } from "@easyhouse/shared";
import { getAccess, getLastArea, isAwaitingValidation } from "./access";

/**
 * Para onde vai cada pessoa depois de entrar (e quando abre "/"):
 *  - com papel → primeiro separador do papel (na última área usada, senão Construir, senão Serviços);
 *  - conta por validar → ecrã de estado (/registo/estado);
 *  - Direção sem papel de área → Utilizadores e acessos;
 *  - sem nada → ecrã "sem acesso" de Construir.
 */
export async function landingPath(): Promise<string> {
  const me = await getAccess();
  if (!me) return "/login";
  const area = preferredArea(me.access, await getLastArea());
  if (area) return firstTabHref(me.access, area) ?? `/${AREA_SLUG[area]}`;
  if (await isAwaitingValidation(me)) return "/registo/estado";
  if (me.access.isSuperadmin) return "/admin/acessos";
  return `/${AREA_SLUG.build}`;
}

/** Só caminhos internos (evita "//exemplo.com" e URLs absolutos). */
export function safeNext(next: unknown): string | null {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : null;
}
