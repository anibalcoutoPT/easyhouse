import "server-only";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { PIN_RE, TEAM_CODE_RE, crewEmail, generatePin } from "@easyhouse/shared";
import { createServiceClient } from "@/lib/supabase/server";

// Equipa de obra: contas sem SMS nem email (CLAUDE.md regra 4: a service role só aqui, no servidor).
//  * o construtor cria a pessoa (nome) → conta no Auth com email técnico w-<id>@equipa.easyhouse.invalid e o PIN
//    de 6 dígitos como palavra-passe; o PIN mostra-se UMA vez (não fica guardado em claro: só bcrypt na BD);
//  * entrada na app com o código do construtor (ex.: RIB-4821) + PIN, com limite de tentativas;
//  * repor o PIN; desativar a pessoa (feito com o RLS, sem service role).

export type CrewResult<T = object> = ({ ok: true } & T) | { ok: false; error: string; status?: number };

export const createCrewSchema = z.object({
  name: z.string().trim().min(1).max(80),
  lead: z.boolean().default(false),
  hourlyCostCents: z.number().int().min(0).max(100_000).default(0),
  workIds: z.array(z.string().uuid()).max(50).default([]),
});

/** Construtor de quem chama (só gestores: papel builder + builder_members), com o plano e os limites. */
async function managerPlan(supabase: SupabaseClient) {
  const { data } = await supabase.rpc("my_plan");
  const plan = (Array.isArray(data) ? data[0] : data) as
    | { builder_id: string; is_pro: boolean; crew_count: number; free_max_crew: number }
    | undefined;
  return plan ?? null;
}

async function audit(actorId: string, action: string, entityId: string, after: Record<string, unknown>) {
  await createServiceClient().from("audit_log").insert({ actor_id: actorId, action, entity: "crew_members", entity_id: entityId, after });
}

/** Grava um PIN novo, único dentro do construtor. Tenta até encontrar um livre. */
async function assignPin(memberId: string, userId: string): Promise<string> {
  const admin = createServiceClient();
  for (let i = 0; i < 20; i++) {
    const pin = generatePin();
    const { data: free, error } = await admin.rpc("crew_set_pin", { p_crew_member_id: memberId, p_pin: pin });
    if (error) throw error;
    if (!free) continue;
    const { error: authError } = await admin.auth.admin.updateUserById(userId, { password: pin });
    if (authError) throw authError;
    return pin;
  }
  throw new Error("site.err.generic");
}

export async function createCrewMember(
  supabase: SupabaseClient,
  actorId: string,
  input: z.input<typeof createCrewSchema>,
): Promise<CrewResult<{ id: string; pin: string; teamCode: string }>> {
  const parsed = createCrewSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "site.err.invalid", status: 400 };
  const v = parsed.data;
  const plan = await managerPlan(supabase);
  if (!plan) return { ok: false, error: "site.err.notFound", status: 403 };
  if (!plan.is_pro && plan.crew_count >= plan.free_max_crew) return { ok: false, error: "plan.err.limitCrew", status: 402 };

  // As obras têm de ser do mesmo construtor (lidas com o RLS de quem pede).
  if (v.workIds.length) {
    const { data: works } = await supabase.from("site_works").select("id").in("id", v.workIds).eq("builder_id", plan.builder_id);
    if ((works ?? []).length !== v.workIds.length) return { ok: false, error: "site.err.notFound", status: 403 };
  }

  const admin = createServiceClient();
  const tempPin = generatePin();
  const { data: created, error: authError } = await admin.auth.admin.createUser({
    email: crewEmail(randomUUID()),
    password: tempPin,
    email_confirm: true,
    user_metadata: { name: v.name, crew: true },
  });
  if (authError || !created.user) return { ok: false, error: "site.err.generic", status: 500 };
  const userId = created.user.id;

  try {
    const { error: roleError } = await admin.from("user_area_roles").insert({ user_id: userId, area: "build", role: "site_worker" });
    if (roleError) throw roleError;
    const { data: member, error: memberError } = await admin
      .from("crew_members")
      .insert({ builder_id: plan.builder_id, user_id: userId, name: v.name, lead: v.lead })
      .select("id")
      .single();
    if (memberError || !member) throw memberError ?? new Error("site.err.generic");
    await admin.from("crew_rates").insert({ crew_member_id: member.id, hourly_cost_cents: v.hourlyCostCents });
    if (v.workIds.length) {
      await admin.from("crew_assignments").insert(v.workIds.map((w) => ({ crew_member_id: member.id, work_id: w })));
    }
    const pin = await assignPin(member.id, userId);
    const { data: b } = await admin.from("builders").select("team_code").eq("id", plan.builder_id).single();
    await audit(actorId, "crew_created", member.id, { name: v.name, lead: v.lead, works: v.workIds });
    return { ok: true, id: member.id, pin, teamCode: b?.team_code ?? "" };
  } catch (e) {
    // Nada a meio: apaga a conta criada (o perfil e a ficha vão em cascata).
    await admin.auth.admin.deleteUser(userId);
    const msg = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String(e.message) : "";
    return { ok: false, error: msg.startsWith("plan.err.") ? msg : "site.err.generic", status: msg.startsWith("plan.err.") ? 402 : 500 };
  }
}

export async function resetCrewPin(supabase: SupabaseClient, actorId: string, memberId: string): Promise<CrewResult<{ pin: string }>> {
  if (!z.string().uuid().safeParse(memberId).success) return { ok: false, error: "site.err.invalid", status: 400 };
  const plan = await managerPlan(supabase);
  if (!plan) return { ok: false, error: "site.err.notFound", status: 403 };
  // RLS: o construtor só lê a sua equipa.
  const { data: m } = await supabase.from("crew_members").select("id, user_id, builder_id").eq("id", memberId).maybeSingle();
  if (!m || m.builder_id !== plan.builder_id) return { ok: false, error: "site.err.notFound", status: 404 };
  const pin = await assignPin(m.id, m.user_id);
  // Termina as sessões abertas noutros telemóveis.
  await createServiceClient().auth.admin.signOut(m.user_id, "global").catch(() => {});
  await audit(actorId, "crew_pin_reset", m.id, {});
  return { ok: true, pin };
}

// ---------------------------------------------------------------------------
// Entrada da equipa: código do construtor + PIN
// ---------------------------------------------------------------------------
const MAX_FAILS_PER_CODE = 5;
const MAX_FAILS_PER_IP = 10;
const WINDOW_MIN = 15;

export const crewLoginSchema = z.object({
  code: z.string().trim().toUpperCase().regex(TEAM_CODE_RE),
  pin: z.string().regex(PIN_RE),
});

async function recentFails(key: string): Promise<number> {
  const since = new Date(Date.now() - WINDOW_MIN * 60_000).toISOString();
  const { count } = await createServiceClient()
    .from("crew_login_attempts")
    .select("id", { count: "exact", head: true })
    .eq("key", key)
    .eq("success", false)
    .gte("created_at", since);
  return count ?? 0;
}

export async function crewLogin(
  input: unknown,
  ip: string,
): Promise<CrewResult<{ access_token: string; refresh_token: string; expires_at: number | null }>> {
  const parsed = crewLoginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "crew.login.invalid", status: 400 };
  const { code, pin } = parsed.data;
  const codeKey = `code:${code}`;
  const ipKey = `ip:${ip}`;
  if ((await recentFails(codeKey)) >= MAX_FAILS_PER_CODE || (await recentFails(ipKey)) >= MAX_FAILS_PER_IP) {
    return { ok: false, error: "crew.login.tooMany", status: 429 };
  }

  const admin = createServiceClient();
  const { data } = await admin.rpc("crew_find_by_pin", { p_team_code: code, p_pin: pin });
  const hit = (Array.isArray(data) ? data[0] : data) as { email: string } | undefined;
  await admin.from("crew_login_attempts").insert([
    { key: codeKey, success: Boolean(hit) },
    { key: ipKey, success: Boolean(hit) },
  ]);
  if (!hit) return { ok: false, error: "crew.login.invalid", status: 401 };

  // Sessão normal do Supabase Auth (a app guarda-a e renova-a como as outras contas).
  const { createClient } = await import("@supabase/supabase-js");
  const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: session, error } = await anon.auth.signInWithPassword({ email: hit.email, password: pin });
  if (error || !session.session) return { ok: false, error: "crew.login.invalid", status: 401 };
  return {
    ok: true,
    access_token: session.session.access_token,
    refresh_token: session.session.refresh_token,
    expires_at: session.session.expires_at ?? null,
  };
}
