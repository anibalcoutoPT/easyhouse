import { notFound, redirect } from "next/navigation";
import { AREA_SLUG, ROLE_SLUG, firstTabHref, isAreaAdmin, roleIn, tabsFor, type Area, type Role } from "@easyhouse/shared";
import { getAccess, getLastArea, isAwaitingValidation } from "@/lib/access";
import { getT } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "./AppShell";
import { NoAccess } from "./NoAccess";
import { SoonPage } from "./SoonPage";
import { LiveRefresh } from "@/components/services/LiveRefresh";
import { BUILD_LIVE_TABLES, SERVICES_LIVE_TABLES, WORK_LIVE_TABLES } from "@/lib/live-tables";
import { servicesCounts } from "@/lib/services/data";
import { buildCounts } from "@/lib/build/data";
import { buildAdminCounts } from "@/lib/admin/build";

// Peças comuns às rotas das áreas. Todas as verificações de papel são feitas aqui, NO SERVIDOR;
// o RLS volta a impor as mesmas regras nos dados.
//
// Rotas: /construir/<papel>/<separador>, /servicos/<papel>/<separador>, /admin/<area>/<separador>.
// Os separadores ainda por fazer caem na rota dinâmica [separador] (SoonPage); quando uma fase
// cria, por exemplo, app/servicos/cliente/procurar/page.tsx, essa página estática passa à frente.

async function requireMe() {
  const me = await getAccess();
  if (!me) redirect("/login");
  return me;
}

/** Layout de /construir e /servicos: shell com os separadores do papel do utilizador nesta área. */
/** `tabsRole`: separadores de outro papel da área (Trabalho: quem tem perfil profissional usa os de "Recrutar"). */
export async function AreaLayout({ area, tabsRole, children }: { area: Area; tabsRole?: Role; children: React.ReactNode }) {
  const me = await requireMe();
  if (await isAwaitingValidation(me)) redirect("/registo/estado");
  const role = roleIn(me.access, area);
  const tabRole = tabsRole ?? role;
  const tabs = tabRole && tabRole !== "admin" ? tabsFor(area, tabRole, me.access.isSuperadmin) : [];
  // Contadores (cnt do protótipo) e atualização em tempo real entre os dois lados de cada área:
  // Serviços (cliente e profissional) e Construir (família, mediadora, construtor e fiscal).
  const services = area === "services" && (role === "client" || role === "professional") ? role : null;
  const build = area === "build" && (role === "family" || role === "builder" || role === "mediator" || role === "inspector") ? role : null;
  const counts = services ? await servicesCounts(services) : build ? await buildCounts(build) : {};
  const work = area === "work" ? roleIn(me.access, "work") : null;
  const live = services ?? build ?? work;
  return (
    <AppShell area={area} tabs={tabs} counts={counts}>
      {live && <LiveRefresh channel={`${live}-${me.userId}`} tables={build ? BUILD_LIVE_TABLES[build] : work ? WORK_LIVE_TABLES : SERVICES_LIVE_TABLES} />}
      {children}
    </AppShell>
  );
}

/** /construir e /servicos: vai para o primeiro separador do papel, ou mostra o ecrã "sem acesso". */
export async function AreaIndex({ area }: { area: Exclude<Area, "work"> }) {
  const me = await requireMe();
  const href = firstTabHref(me.access, area);
  if (href) redirect(href);
  return <NoAccess area={area} />;
}

/** /<area>/<papel>: só entra quem tem esse papel nesta área. */
export async function RoleGuard({ area, roleSlug, children }: { area: Area; roleSlug: string; children: React.ReactNode }) {
  const me = await requireMe();
  const role = roleIn(me.access, area);
  if (!role || ROLE_SLUG[area][role] !== roleSlug) redirect(`/${AREA_SLUG[area]}`);
  return <>{children}</>;
}

/** Separador de um papel (ainda por construir). */
export async function RoleTabPage({ area, roleSlug, tab }: { area: Area; roleSlug: string; tab: string }) {
  const me = await requireMe();
  const role = roleIn(me.access, area);
  const href = `/${AREA_SLUG[area]}/${roleSlug}/${tab}`;
  const def = role ? tabsFor(area, role, me.access.isSuperadmin).find((x) => x.href === href) : undefined;
  if (!def) notFound();
  const t = await getT();
  return <SoonPage title={t(def.labelKey)} icon={def.icon} />;
}

/** Contadores do backoffice de uma área (cnt do protótipo): contas por validar e, em Construir, as filas de cada separador. */
async function adminCounts(area: Area): Promise<Record<string, number>> {
  const supabase = await createClient();
  const [{ count }, build] = await Promise.all([
    supabase.from("account_requests").select("id", { count: "exact", head: true }).eq("area", area).eq("status", "pending"),
    area === "build" ? buildAdminCounts() : Promise.resolve({}),
  ]);
  return { "novas-contas": count ?? 0, ...build };
}

/** Layout do backoffice de uma área (/admin/construir, /admin/servicos). */
export async function AdminAreaLayout({ area, children }: { area: Area; children: React.ReactNode }) {
  const me = await requireMe();
  if (!isAreaAdmin(me.access, area)) redirect("/admin");
  return (
    <AppShell area={area} tabs={tabsFor(area, "admin", me.access.isSuperadmin)} counts={await adminCounts(area)}>
      {children}
    </AppShell>
  );
}

/** Layout das páginas só da Direção (/admin/acessos, /admin/direcao/*): a área é a última usada. */
export async function DirectionLayout({ children }: { children: React.ReactNode }) {
  const me = await requireMe();
  if (!me.access.isSuperadmin) redirect("/admin");
  const area = (await getLastArea()) ?? "build";
  return (
    <AppShell area={area} tabs={tabsFor(area, "admin", true)} counts={await adminCounts(area)}>
      {children}
    </AppShell>
  );
}

/** Separador do backoffice de uma área (ainda por construir). */
export async function AdminTabPage({ area, tab }: { area: Area; tab: string }) {
  const me = await requireMe();
  const def = tabsFor(area, "admin", me.access.isSuperadmin).find((x) => x.href === `/admin/${AREA_SLUG[area]}/${tab}`);
  if (!def) notFound();
  const t = await getT();
  return <SoonPage title={t(def.labelKey)} icon={def.icon} />;
}
