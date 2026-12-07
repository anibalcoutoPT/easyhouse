import "server-only";
import {
  DEFAULT_SERVICES_REVENUE,
  REGISTRATION_BUCKET,
  type AccountRequestStatus,
  type AccountType,
  type Area,
  type PlanPrices,
  type ServicesRevenueHypotheses,
} from "@easyhouse/shared";
import { createClient } from "@/lib/supabase/server";
import { getFees } from "@/lib/services/data";

// Leituras do backoffice. Tudo com a sessão de quem está a ver: o RLS só devolve o que o papel permite
// (admin da área: pedidos e perfis da sua área; Direção: tudo, incluindo audit_log e acessos).

export interface AccountDoc { id: string; doc_type: string; file_name: string; url: string | null }

export interface AdminAccountRequest {
  id: string;
  user_id: string;
  requested_type: AccountType;
  area: Area;
  requested_role: string;
  granted_role: string | null;
  data: Record<string, string>;
  status: AccountRequestStatus;
  admin_message: string | null;
  reject_reason: string | null;
  reject_reason_key: string | null;
  created_at: string;
  decided_at: string | null;
  name: string;
  email: string;
  phone: string | null;
  district: string | null;
  decidedBy: string | null;
  docs: AccountDoc[];
}

/** Novas contas de uma área, com dados, documentos (links assinados de 10 min) e quem decidiu. */
export async function listAccountRequests(area: Area): Promise<AdminAccountRequest[]> {
  const supabase = await createClient();
  const { data: reqs } = await supabase
    .from("account_requests")
    .select("id, user_id, requested_type, area, requested_role, granted_role, data, status, admin_message, reject_reason, reject_reason_key, created_at, decided_at, decided_by")
    .eq("area", area)
    .order("created_at", { ascending: false });
  const rows = reqs ?? [];
  const ids = [...new Set(rows.flatMap((r) => [r.user_id, r.decided_by].filter(Boolean) as string[]))];
  const [{ data: profiles }, { data: docs }] = await Promise.all([
    ids.length ? supabase.from("profiles").select("id, name, email, phone, district").in("id", ids) : Promise.resolve({ data: [] }),
    rows.length
      ? supabase.from("account_documents").select("id, request_id, doc_type, file_name, storage_path, uploaded_at").in("request_id", rows.map((r) => r.id)).order("uploaded_at")
      : Promise.resolve({ data: [] }),
  ]);
  const byId = new Map((profiles ?? []).map((p) => [p.id, p]));
  const paths = (docs ?? []).map((d) => d.storage_path);
  const signed = paths.length ? (await supabase.storage.from(REGISTRATION_BUCKET).createSignedUrls(paths, 600)).data ?? [] : [];
  const urlOf = new Map(signed.map((s) => [s.path, s.signedUrl]));

  return rows.map((r) => {
    const p = byId.get(r.user_id);
    return {
      ...r,
      requested_type: r.requested_type as AccountType,
      area: r.area as Area,
      status: r.status as AccountRequestStatus,
      data: (r.data ?? {}) as Record<string, string>,
      name: p?.name || p?.email || "",
      email: p?.email ?? "",
      phone: p?.phone ?? null,
      district: p?.district ?? null,
      decidedBy: r.decided_by ? byId.get(r.decided_by)?.name ?? null : null,
      docs: (docs ?? []).filter((d) => d.request_id === r.id)
        .map((d) => ({ id: d.id, doc_type: d.doc_type, file_name: d.file_name, url: urlOf.get(d.storage_path) ?? null })),
    };
  });
}

export interface PendingProfessional { id: string; name: string; category_key: string; municipality: string; district: string }

export async function listPendingProfessionals(): Promise<PendingProfessional[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("professionals")
    .select("id, name, category_key, municipality, district")
    .eq("status", "pending")
    .order("created_at");
  return data ?? [];
}

export interface AdminComplaint {
  id: string;
  ref: string;
  type: "guarantee" | "contact";
  body: string;
  status: "open" | "resolved";
  resolution: string | null;
  client: string;
  professional: string | null;
  created_at: string;
}

export async function listComplaints(): Promise<AdminComplaint[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("complaints")
    .select("id, ref, type, body, status, resolution, client_id, created_at, booking:bookings(professional:professionals(name))")
    .order("status")
    .order("created_at", { ascending: false });
  const rows = data ?? [];
  const ids = [...new Set(rows.map((r) => r.client_id))];
  const { data: profiles } = ids.length ? await supabase.from("profiles").select("id, name").in("id", ids) : { data: [] };
  const names = new Map((profiles ?? []).map((p) => [p.id, p.name]));
  return rows.map((r) => {
    const booking = r.booking as unknown as { professional: { name: string } | null } | null;
    return {
      id: r.id, ref: r.ref, type: r.type as AdminComplaint["type"], body: r.body, status: r.status as AdminComplaint["status"],
      resolution: r.resolution, created_at: r.created_at,
      client: shortName(names.get(r.client_id) ?? ""), professional: booking?.professional?.name ?? null,
    };
  });
}

/** "Luísa Pereira" → "Luísa P." (como no protótipo: dados de clientes resumidos no backoffice). */
function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1]![0]}.` : name;
}

export interface ServicesMetrics {
  activeProfessionals: number;
  bookings: number;
  avgRating: number;
  openComplaints: number;
  byCategory: { key: string; count: number }[];
}

export async function getServicesMetrics(): Promise<ServicesMetrics> {
  const supabase = await createClient();
  const [{ data: pros }, { count: bookings }, { count: open }, { data: cats }] = await Promise.all([
    supabase.from("professionals").select("category_key, rating").eq("status", "active"),
    supabase.from("bookings").select("id", { count: "exact", head: true }),
    supabase.from("complaints").select("id", { count: "exact", head: true }).eq("status", "open"),
    supabase.from("service_categories").select("key, sort").order("sort"),
  ]);
  const active = pros ?? [];
  return {
    activeProfessionals: active.length,
    bookings: bookings ?? 0,
    avgRating: active.length ? active.reduce((a, p) => a + Number(p.rating), 0) / active.length : 0,
    openComplaints: open ?? 0,
    byCategory: (cats ?? []).map((c) => ({ key: c.key, count: active.filter((p) => p.category_key === c.key).length })),
  };
}

export interface RevenueData {
  hypotheses: ServicesRevenueHypotheses;
  plans: PlanPrices;
  commissionPct: number;
  clientFeePct: number;
  realized: { paidJobs: number; gmvCents: number; commissionCents: number; clientFeeCents: number };
}

/** Receita Serviços: hipóteses (settings) + realizado (marcações pagas, valores gravados em cada marcação). */
export async function getServicesRevenue(): Promise<RevenueData> {
  const supabase = await createClient();
  const [fees, { data: settings }, { data: paid }] = await Promise.all([
    getFees(),
    supabase.from("settings").select("key, value").in("key", ["plans", "services_revenue"]),
    supabase.from("bookings").select("price_cents, callout_cents, commission_cents, service_fee_cents").eq("status", "paid"),
  ]);
  const get = (k: string) => settings?.find((s) => s.key === k)?.value as Record<string, number> | undefined;
  const rows = paid ?? [];
  return {
    hypotheses: { ...DEFAULT_SERVICES_REVENUE, ...(get("services_revenue") as Partial<ServicesRevenueHypotheses> | undefined) },
    plans: { proMonthlyCents: 2900, casaTranquilaMonthlyCents: 700, ...(get("plans") as Partial<PlanPrices> | undefined) },
    commissionPct: fees.servicesCommissionPct,
    clientFeePct: fees.servicesClientFeePct,
    realized: {
      paidJobs: rows.length,
      gmvCents: rows.reduce((a, b) => a + b.price_cents + b.callout_cents, 0),
      commissionCents: rows.reduce((a, b) => a + (b.commission_cents ?? 0), 0),
      clientFeeCents: rows.reduce((a, b) => a + (b.service_fee_cents ?? 0), 0),
    },
  };
}

export interface AdminUser { id: string; name: string; email: string; is_superadmin: boolean; build_role: string | null; services_role: string | null }

export async function listAdminUsers(): Promise<AdminUser[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("admin_users");
  return (data ?? []) as AdminUser[];
}

export interface AccessRequest { id: string; user_id: string; name: string; email: string; area: Area; reason: "access" | "mediator"; created_at: string }

export async function listPendingAccessRequests(): Promise<AccessRequest[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("area_access_requests")
    .select("id, user_id, area, reason, created_at, profile:profiles!area_access_requests_user_id_fkey(name, email)")
    .eq("status", "pending")
    .order("created_at");
  return (data ?? []).map((r) => {
    const p = r.profile as unknown as { name: string; email: string } | null;
    return { id: r.id, user_id: r.user_id, area: r.area as Area, reason: r.reason as AccessRequest["reason"], created_at: r.created_at, name: p?.name || p?.email || "", email: p?.email ?? "" };
  });
}
