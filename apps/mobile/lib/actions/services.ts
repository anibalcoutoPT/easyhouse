import { PRICE_FACTORS, type BookingStatus } from "@easyhouse/shared";
import { supabase } from "@/lib/supabase";
import { currentUser } from "@/lib/data/me";
import { getMyProfessional } from "@/lib/data/services";
import { errKey } from "@/lib/errors";

// Ações de Serviços na app: as mesmas de apps/web/src/app/servicos/actions.ts, chamadas com a sessão do
// utilizador. As regras (quem pode, estados, preços) vivem na BD (create_booking, booking_transition,
// report_booking_problem, create_quote_request, choose_proposal e RLS). Erros voltam como chaves de i18n.
// Pagamento: simulado (pay_booking_simulated, migração 20261211200000), sem Stripe na app.

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: `${string}.${string}` };
const fail = (e: unknown): { ok: false; error: `${string}.${string}` } => ({ ok: false, error: errKey(e) });

/** Confirmar marcação (bookForm) e Chamar agora (urgência). */
export async function createBooking(v: {
  professionalId: string;
  kind: "service" | "visit" | "urgent";
  serviceKey?: string;
  slotId?: string;
  description: string;
  urgencyKey?: string;
  photos?: string[];
}): Promise<ActionResult<{ status: BookingStatus }>> {
  const { data: id, error } = await supabase.rpc("create_booking", {
    p_professional_id: v.professionalId,
    p_kind: v.kind,
    p_service_key: v.serviceKey,
    p_slot_id: v.slotId,
    p_description: v.description.slice(0, 2000),
    p_urgency_key: v.urgencyKey,
    p_photos: (v.photos ?? []).slice(0, 6),
  });
  if (error || !id) return fail(error);
  const { data: b } = await supabase.from("bookings").select("status").eq("id", id).single();
  return { ok: true, status: (b?.status ?? "requested") as BookingStatus };
}

/** Aceitar / Recusar / Estou a caminho / Trabalho concluído (profissional) e Cancelar sem custo (cliente). */
export async function transitionBooking(bookingId: string, to: BookingStatus): Promise<ActionResult> {
  const { error } = await supabase.rpc("booking_transition", { p_booking_id: bookingId, p_to: to });
  return error ? fail(error) : { ok: true };
}

/** Confirmar e libertar pagamento (pagamento simulado; só depois de "Trabalho concluído"). */
export async function releasePayment(bookingId: string): Promise<ActionResult> {
  const { error } = await supabase.rpc("pay_booking_simulated", { p_booking_id: bookingId });
  return error ? fail(error) : { ok: true };
}

/** "Algo correu mal" (contact) e "Usar a garantia" (guarantee). */
export async function reportProblem(bookingId: string, type: "contact" | "guarantee", body: string): Promise<ActionResult> {
  const { error } = await supabase.rpc("report_booking_problem", { p_booking_id: bookingId, p_type: type, p_body: body.slice(0, 2000) });
  return error ? fail(error) : { ok: true };
}

/** Publicar avaliação (sAval). */
export async function submitReview(v: {
  bookingId: string; punctuality: number; quality: number; fairPrice: number; cleanliness: number; body: string;
}): Promise<ActionResult> {
  const me = await currentUser();
  if (!me) return { ok: false, error: "services.err.invalid" };
  const { data: b } = await supabase.from("bookings").select("professional_id").eq("id", v.bookingId).maybeSingle();
  if (!b) return { ok: false, error: "services.err.notFound" };
  const { error } = await supabase.from("service_reviews").insert({
    booking_id: v.bookingId,
    client_id: me.id,
    professional_id: b.professional_id,
    punctuality: v.punctuality,
    quality: v.quality,
    fair_price: v.fairPrice,
    cleanliness: v.cleanliness,
    body: v.body.trim().slice(0, 2000),
  });
  return error ? fail(error) : { ok: true };
}

/** Pedir orçamentos (enviado aos 3 profissionais mais bem avaliados da profissão). */
export async function createQuoteRequest(title: string, categoryKey: string, description: string): Promise<ActionResult<{ sent: number }>> {
  const { data, error } = await supabase.rpc("create_quote_request", {
    p_title: title.slice(0, 200),
    p_category_key: categoryKey,
    p_description: description.slice(0, 2000),
  });
  if (error) return fail(error);
  return { ok: true, sent: Number((data as { sent?: number } | null)?.sent ?? 0) };
}

/** Escolher uma proposta: o pedido fica adjudicado e aparece em Os meus serviços. */
export async function chooseProposal(proposalId: string): Promise<ActionResult> {
  const { error } = await supabase.rpc("choose_proposal", { p_proposal_id: proposalId });
  return error ? fail(error) : { ok: true };
}

/** Enviar proposta (profissional). O RLS só aceita pedidos em aberto dirigidos a si. */
export async function sendProposal(v: { requestId: string; amountEur: number; duration: string; includes: string }): Promise<ActionResult> {
  if (!(v.amountEur > 0 && v.amountEur <= 1_000_000)) return { ok: false, error: "services.err.amount" };
  const pro = await getMyProfessional();
  if (!pro) return { ok: false, error: "services.err.notFound" };
  const { error } = await supabase.from("service_proposals").insert({
    request_id: v.requestId,
    professional_id: pro.id,
    amount_cents: Math.round(v.amountEur * 100),
    duration: v.duration.trim().slice(0, 100),
    includes: v.includes.trim().slice(0, 1000),
  });
  return error ? fail(error) : { ok: true };
}

/** Manutenção da casa → Marcar agora: o lembrete passa a "Marcado". */
export async function scheduleMaintenance(itemId: string): Promise<ActionResult> {
  const { data, error } = await supabase.from("maintenance_items").update({ status: "booked" })
    .eq("id", itemId).eq("status", "to_schedule").select("id");
  if (error || !data?.length) return fail(error);
  return { ok: true };
}

/** Perfil e preços (ppSave). O guarda da BD só deixa mudar estes campos. */
export async function saveProfessionalProfile(v: { hourlyEur: number; calloutEur: number; acceptsEmergencies: boolean; priceFactor: number }): Promise<ActionResult> {
  if (!(v.hourlyEur >= 0 && v.hourlyEur <= 1000 && v.calloutEur >= 0 && v.calloutEur <= 1000) || !(PRICE_FACTORS as readonly number[]).includes(v.priceFactor)) {
    return { ok: false, error: "services.err.invalid" };
  }
  const pro = await getMyProfessional();
  if (!pro) return { ok: false, error: "services.err.notFound" };
  const { error } = await supabase.from("professionals").update({
    hourly_rate_cents: Math.round(v.hourlyEur * 100),
    callout_cents: Math.round(v.calloutEur * 100),
    accepts_emergencies: v.acceptsEmergencies,
    price_factor: v.priceFactor,
  }).eq("id", pro.id);
  return error ? fail(error) : { ok: true };
}
