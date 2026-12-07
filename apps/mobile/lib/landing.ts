import type { Href } from "expo-router";
import type { Access } from "@easyhouse/shared";

/**
 * Ecrã inicial depois do login, segundo o papel do utilizador.
 * Por agora a app tem um único ecrã inicial (/home, com as áreas e o cadeado); a Etapa 7 acrescenta aqui o
 * primeiro separador de cada papel (como firstTabHref na web).
 */
export function landingPath(_access: Access): Href {
  return "/home";
}
