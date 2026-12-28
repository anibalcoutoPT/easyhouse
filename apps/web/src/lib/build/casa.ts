import "server-only";
import { cache } from "react";
import type { StageStatus } from "@easyhouse/shared";
import { createClient } from "@/lib/supabase/server";
import type { Project, ProjectStage } from "./data";

// Leituras da Casa Garantida, da fiscal e da mediadora com o cliente do utilizador: o RLS decide o que cada um
// vê (família: a sua obra; mediadora: as suas famílias; construtor: as suas obras; fiscal: as obras atribuídas).

export interface ChatMessage {
  id: string;
  author_role: "family" | "mediator" | "system";
  body: string;
  body_key: string | null;
  body_params: Record<string, string | number> | null;
  read_by_family_at: string | null;
  read_by_mediator_at: string | null;
  created_at: string;
}

export interface InspectionReport {
  id: string;
  project_id: string;
  stage_ord: number;
  stage_key: string;
  status: "approved" | "corrections";
  assessment: string | null;
  photos: string[];
  decided_at: string;
  inspector_name: string | null;
}

export interface PortfolioFamily {
  id: string;
  name: string;
  municipality: string;
  district: string;
  stage: number;
  next_action: string | null;
  next_action_key: string | null;
  next_action_params: Record<string, string | number> | null;
  alert: string | null;
  alert_key: string | null;
  unread: number;
}

export interface PendingInspection {
  id: string;
  requested_at: string;
  visit_due_at: string;
  /** Pontos a verificar, copiados da lista "Pontos de vistoria" quando a vistoria foi pedida. */
  checklist_keys: string[];
  project: { id: string; title: string; municipality: string; district: string; contract_value_cents: number; builder: string };
  stage: { id: string; ord: number; name_key: string; pct: number };
}

export interface AgendaItem {
  id: string;
  kind: "appointment" | "inspection";
  at: string;
  family: string;
  subject: string;
  stageOrd?: number;
  stageKey?: string;
}

const one = <X,>(x: X | X[] | null | undefined): X | null => (Array.isArray(x) ? x[0] ?? null : x ?? null);

const PROJECT_COLS =
  "id, family_id, title, municipality, district, contract_value_cents, builder:builders(id, trading_name), " +
  "stages:project_stages(id, ord, name_key, pct, status)";

function toProject(raw: unknown): (Project & { family_id: string }) | null {
  if (!raw) return null;
  const r = raw as Project & { family_id: string; builder: Project["builder"] | Project["builder"][] };
  return { ...r, builder: one(r.builder), stages: [...r.stages].sort((a, b) => a.ord - b.ord) };
}

/** Obra Casa Garantida de uma família, com os relatórios da fiscal (A minha obra). */
export async function getFamilyProject(familyId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("projects").select(PROJECT_COLS).eq("family_id", familyId).order("created_at").limit(1).maybeSingle();
  const project = toProject(data);
  if (!project) return null;
  const { data: reports } = await supabase.rpc("inspection_reports", { p_project_id: project.id });
  return { project, reports: (reports ?? []) as InspectionReport[] };
}

/** A etapa de que o construtor pode pedir vistoria: a primeira por pagar, se estiver em curso ou com correções. */
export function stageToInspect(stages: readonly ProjectStage[]): ProjectStage | null {
  const cur = stages.find((s) => s.status !== "paid");
  return cur && (cur.status === "in_progress" || cur.status === "corrections") ? cur : null;
}

/** Conversa da família com a mediadora (o mesmo fio para os dois lados). */
export async function listFamilyMessages(familyId: string): Promise<ChatMessage[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("family_messages")
    .select("id, author_role, body, body_key, body_params, read_by_family_at, read_by_mediator_at, created_at")
    .eq("family_id", familyId)
    .order("created_at");
  return (data ?? []) as ChatMessage[];
}

/** Carteira da mediadora (V.casa_mediador_carteira), com as mensagens por ler de cada família. */
export const getMediatorPortfolio = cache(async (): Promise<PortfolioFamily[]> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return [];
  const [{ data: fams }, { data: unread }] = await Promise.all([
    supabase.from("families")
      .select("id, name, municipality, district, stage, next_action, next_action_key, next_action_params, alert, alert_key")
      .eq("mediator_id", auth.user.id)
      .order("stage", { ascending: false })
      .order("name"),
    supabase.from("family_messages").select("family_id").eq("author_role", "family").is("read_by_mediator_at", null),
  ]);
  const counts = new Map<string, number>();
  for (const m of unread ?? []) counts.set(m.family_id, (counts.get(m.family_id) ?? 0) + 1);
  return ((fams ?? []) as Omit<PortfolioFamily, "unread">[]).map((f) => ({ ...f, unread: counts.get(f.id) ?? 0 }));
});

/** Agenda da mediadora: chamadas e visitas marcadas, mais as vistorias pedidas nas obras das suas famílias. */
export async function getMediatorAgenda(): Promise<AgendaItem[]> {
  const supabase = await createClient();
  const families = await getMediatorPortfolio();
  const ids = families.map((f) => f.id);
  if (!ids.length) return [];
  const name = new Map(families.map((f) => [f.id, f.name]));
  const [{ data: appts }, { data: insp }] = await Promise.all([
    supabase.from("appointments").select("id, family_id, starts_at, subject").in("family_id", ids)
      .gte("starts_at", new Date(Date.now() - 12 * 3600_000).toISOString()).order("starts_at"),
    supabase.from("inspections")
      .select("id, visit_due_at, project:projects!inner(family_id), stage:project_stages(ord, name_key)")
      .eq("status", "requested").in("project.family_id", ids),
  ]);
  const items: AgendaItem[] = [
    ...(appts ?? []).map((a) => ({ id: a.id, kind: "appointment" as const, at: a.starts_at, family: name.get(a.family_id) ?? "", subject: a.subject })),
    ...((insp ?? []) as unknown as { id: string; visit_due_at: string; project: unknown; stage: unknown }[]).map((i) => {
      const p = one(i.project as { family_id: string } | { family_id: string }[]);
      const s = one(i.stage as { ord: number; name_key: string } | { ord: number; name_key: string }[]);
      return {
        id: i.id, kind: "inspection" as const, at: i.visit_due_at, family: name.get(p?.family_id ?? "") ?? "", subject: "",
        stageOrd: s?.ord, stageKey: s?.name_key,
      };
    }),
  ];
  return items.sort((a, b) => a.at.localeCompare(b.at));
}

/** Vistorias pedidas à fiscal (V.casa_fiscal_vistorias). */
export async function listPendingInspections(): Promise<PendingInspection[]> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return [];
  const { data } = await supabase
    .from("inspections")
    .select("id, requested_at, visit_due_at, checklist_keys, " +
      "project:projects(id, title, municipality, district, contract_value_cents, builder:builders(trading_name)), " +
      "stage:project_stages(id, ord, name_key, pct)")
    .eq("status", "requested")
    .eq("inspector_id", auth.user.id)
    .order("requested_at");
  type Raw = { id: string; requested_at: string; visit_due_at: string; checklist_keys: string[] | null; project: unknown; stage: unknown };
  return ((data ?? []) as unknown as Raw[]).flatMap((r) => {
    const p = one(r.project as (Omit<PendingInspection["project"], "builder"> & { builder: unknown }) | null);
    const s = one(r.stage as PendingInspection["stage"] | null);
    if (!p || !s) return [];
    const b = one(p.builder as { trading_name: string } | { trading_name: string }[] | null);
    return [{ id: r.id, requested_at: r.requested_at, visit_due_at: r.visit_due_at, checklist_keys: r.checklist_keys ?? [], project: { ...p, builder: b?.trading_name ?? "" }, stage: s }];
  });
}

/** Relatórios das obras atribuídas à fiscal (V.casa_fiscal_historico). */
export async function listInspectorReports(): Promise<InspectionReport[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("inspection_reports", {});
  return (data ?? []) as InspectionReport[];
}

/** Receita Construir realizada: taxas da caução simulada (mediação e sucesso) por obra. */
export async function getBuildRevenueByProject() {
  const supabase = await createClient();
  const [{ data: projects }, { data: moves }] = await Promise.all([
    supabase.from("projects").select("id, title, municipality, contract_value_cents, mediation_fee_pct, success_fee_pct, stages:project_stages(pct, status)").order("created_at"),
    supabase.from("escrow_movements").select("project_id, type, amount_cents"),
  ]);
  return ((projects ?? []) as unknown as {
    id: string; title: string; municipality: string; contract_value_cents: number;
    mediation_fee_pct: number; success_fee_pct: number; stages: { pct: number; status: StageStatus }[];
  }[]).map((p) => {
    const mine = (moves ?? []).filter((m) => m.project_id === p.id);
    const sum = (types: string[]) => mine.filter((m) => types.includes(m.type)).reduce((a, m) => a + Number(m.amount_cents), 0);
    return {
      ...p,
      paidPct: p.stages.filter((s) => s.status === "paid").reduce((a, s) => a + s.pct, 0),
      mediationTotalCents: Math.round((p.contract_value_cents * Number(p.mediation_fee_pct)) / 100),
      successTotalCents: Math.round((p.contract_value_cents * Number(p.success_fee_pct)) / 100),
      mediationBilledCents: sum(["fee_mediation_award", "fee_mediation_handover"]),
      successBilledCents: sum(["fee_success"]),
    };
  });
}
