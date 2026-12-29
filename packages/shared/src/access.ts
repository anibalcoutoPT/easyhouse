// Regras de acesso partilhadas pela web e pela app.
// A fonte de verdade é a base de dados (RLS + has_role). Isto serve para a interface
// (mostrar/esconder menus, cadeado na área) e para verificações no servidor.

export type Area = "build" | "services" | "work";

export const BUILD_ROLES = ["family", "mediator", "builder", "inspector", "admin", "site_worker"] as const;
export const SERVICES_ROLES = ["client", "professional", "admin"] as const;
/** Trabalho: procuro trabalho, por conta própria, empresa. Os administradores são os de Construir e a Direção. */
export const WORK_ROLES = ["worker", "self_employed", "business"] as const;

export type BuildRole = (typeof BUILD_ROLES)[number];
export type ServicesRole = (typeof SERVICES_ROLES)[number];
export type WorkRole = (typeof WORK_ROLES)[number];
export type Role = BuildRole | ServicesRole | WorkRole;

export interface AreaRole {
  area: Area;
  role: Role;
}

export interface Access {
  roles: AreaRole[];
  isSuperadmin: boolean;
}

export function roleIn(access: Access, area: Area): Role | null {
  return access.roles.find((r) => r.area === area)?.role ?? null;
}

export function hasRole(access: Access, area: Area, roles: readonly Role[]): boolean {
  const r = roleIn(access, area);
  return r !== null && roles.includes(r);
}

export function canOpenArea(access: Access, area: Area): boolean {
  return access.isSuperadmin || roleIn(access, area) !== null;
}

export function isAreaAdmin(access: Access, area: Area): boolean {
  return access.isSuperadmin || hasRole(access, area, ["admin"]);
}

/** Pode entrar no backoffice (/admin) se for admin de alguma área ou Direção. */
export function canOpenBackoffice(access: Access): boolean {
  return access.isSuperadmin || access.roles.some((r) => r.role === "admin");
}
