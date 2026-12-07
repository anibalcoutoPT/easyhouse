import type { Href } from "expo-router";
import type { Access } from "@easyhouse/shared";
import { landingHref } from "./tabs";

/**
 * Ecrã inicial depois do login, segundo o papel do utilizador (como firstTabHref na web):
 * primeiro separador do papel, /estado se a conta ainda não tem papel, /backoffice se só é administração.
 */
export function landingPath(access: Access): Href {
  return landingHref(access);
}
