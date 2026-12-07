"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { PRICE_FACTORS, type BookingStatus } from "@easyhouse/shared";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/access";
import { getMyProfessional } from "@/lib/services/data";
import { createBookingPaymentIntent, releaseBookingPayment } from "@/lib/payments";

// Ações de Serviços. As regras (quem pode, que estado segue, preço) vivem na BD: funções
// create_booking, booking_transition, report_booking_problem, create_quote_request, choose_proposal e RLS.
// Os erros voltam como chaves de i18n (services.err.*).

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const errKey = (e: unknown): string => {
  const msg = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String(e.message) : "";
  return msg.startsWith("services.err.") ? msg : "services.err.generic";
};

const revalidateServices = () => revalidatePath("/servicos", "layout");

const bookingSchema = z.object({
  professionalId: z.string().uuid(),
  kind: z.enum(["service", "visit", "urgent"]),
  serviceKey: z.string().max(80).optional(),
  slotId: z.string().uuid().optional(),
  description: z.string().max(2000).default(""),
  urgencyKey: z.string().max(40).optional(),
  photos: z.array(z.string().max(300)).max(6).default([]),
});

/** Confirmar marcação (bookForm) e Chamar agora (urgência). */
export async function createBooking(input: z.input<typeof bookingSchema>): Promise<ActionResult<{ status: BookingStatus; clientSecret: string | null }>> {
  const parsed = bookingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "services.err.invalid" };
  const v = parsed.data;
  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("create_booking", {
    p_professional_id: v.professionalId,
    p_kind: v.kind,
    p_service_key: v.serviceKey ?? undefined,
    p_slot_id: v.slotId ?? undefined,
    p_description: v.description,
    p_urgency_key: v.urgencyKey ?? undefined,
    p_photos: v.photos,
  });
  if (error || !id) return { ok: false, error: errKey(error) };
  const { data: b } = await supabase.from("bookings").select("status").eq("id", id).single();
  let clientSecret: string | null = null;
  try {
    clientSecret = await createBookingPaymentIntent(id as string);
  } catch {
    // Stripe indisponível: a marcação fica feita; o pagamento é pedido ao libertar.
  }
  revalidateServices();
  return { ok: true, status: (b?.status ?? "requested") as BookingStatus, clientSecret };
}

/** Aceitar / Recusar / Estou a caminho / Trabalho concluído (profissional) e Cancelar sem custo (cliente). */
export async function transitionBooking(bookingId: string, to: BookingStatus): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(bookingId).success) return { ok: false, error: "services.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("booking_transition", { p_booking_id: bookingId, p_to: to });
  if (error) return { ok: false, error: errKey(error) };
  revalidateServices();
  return { ok: true };
}

/** Confirmar e libertar pagamento (só depois de "Trabalho concluído"). */
export async function releasePayment(bookingId: string): Promise<ActionResult> {
  const me = await getAccess();
  if (!me || !z.string().uuid().safeParse(bookingId).success) return { ok: false, error: "services.err.invalid" };
  // Confirma com o RLS do próprio utilizador que a marcação é sua, antes de usar a service role.
  const supabase = await createClient();
  const { data: mine } = await supabase.from("bookings").select("id").eq("id", bookingId).eq("client_id", me.userId).maybeSingle();
  if (!mine) return { ok: false, error: "services.err.notFound" };
  try {
    await releaseBookingPayment(bookingId, me.userId);
  } catch (e) {
    return { ok: false, error: errKey(e) };
  }
  revalidateServices();
  return { ok: true };
}

/** "Algo correu mal" (contact) e "Usar a garantia" (guarantee). */
export async function reportProblem(bookingId: string, type: "contact" | "guarantee", body: string): Promise<ActionResult> {
  if (!["contact", "guarantee"].includes(type)) return { ok: false, error: "services.err.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("report_booking_problem", { p_booking_id: bookingId, p_type: type, p_body: body.slice(0, 2000) });
  if (error) return { ok: false, error: errKey(error) };
  revalidateServices();
  return { ok: true };
}

const reviewSchema = z.object({
  bookingId: z.string().uuid(),
  punctuality: z.number().int().min(1).max(5),
  quality: z.number().int().min(1).max(5),
  fairPrice: z.number().int().min(1).max(5),
  cleanliness: z.number().int().min(1).max(5),
  body: z.string().max(2000),
});

/** Publicar avaliação (sAval). */
export async function submitReview(input: z.input<typeof reviewSchema>): Promise<ActionResult> {
  const me = await getAccess();
  const parsed = reviewSchema.safeParse(input);
  if (!me || !parsed.success) return { ok: false, error: "services.err.invalid" };
  const v = parsed.data;
  const supabase = await createClient();
  const { data: b } = await supabase.from("bookings").select("professional_id").eq("id", v.bookingId).maybeSingle();
  if (!b) return { ok: false, error: "services.err.notFound" };
  const { error } = await supabase.from("service_reviews").insert({
    booking_id: v.bookingId,
    client_id: me.userId,
    professional_id: b.professional_id,
    punctuality: v.punctuality,
    quality: v.quality,
    fair_price: v.fairPrice,
    cleanliness: v.cleanliness,
    body: v.body.trim(),
  });
  if (error) return { ok: false, error: errKey(error) };
  revalidateServices();
  return { ok: true };
}

/** Pedir orçamentos (enviado aos 3 profissionais mais bem avaliados da profissão). */
export async function createQuoteRequest(title: string, categoryKey: string, description: string): Promise<ActionResult<{ sent: number }>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_quote_request", {
    p_title: title.slice(0, 200),
    p_category_key: categoryKey,
    p_description: description.slice(0, 2000),
  });
  if (error) return { ok: false, error: errKey(error) };
  revalidateServices();
  return { ok: true, sent: Number((data as { sent?: number } | null)?.sent ?? 0) };
}

/** Escolher uma proposta: o pedido fica adjudicado e aparece em Os meus serviços. */
export async function chooseProposal(proposalId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("choose_proposal", { p_proposal_id: proposalId });
  if (error) return { ok: false, error: errKey(error) };
  revalidateServices();
  return { ok: true };
}

const proposalSchema = z.object({
  requestId: z.string().uuid(),
  amountEur: z.number().positive().max(1_000_000),
  duration: z.string().max(100),
  includes: z.string().max(1000),
});

/** Enviar proposta (profissional). O RLS só aceita pedidos em aberto dirigidos a si. */
export async function sendProposal(input: z.input<typeof proposalSchema>): Promise<ActionResult> {
  const parsed = proposalSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "services.err.amount" };
  const pro = await getMyProfessional();
  if (!pro) return { ok: false, error: "services.err.notFound" };
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("service_proposals").insert({
    request_id: v.requestId,
    professional_id: pro.id,
    amount_cents: Math.round(v.amountEur * 100),
    duration: v.duration.trim(),
    includes: v.includes.trim(),
  });
  if (error) return { ok: false, error: errKey(error) };
  revalidateServices();
  return { ok: true };
}

/** Manutenção da casa → Marcar agora: o lembrete passa a "Marcado" e segue para Procurar. */
export async function scheduleMaintenance(itemId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("maintenance_items")
    .update({ status: "booked" })
    .eq("id", itemId)
    .eq("status", "to_schedule")
    .select("id");
  if (error || !data?.length) return { ok: false, error: errKey(error) };
  revalidateServices();
  return { ok: true };
}

const profileSchema = z.object({
  hourlyEur: z.number().min(0).max(1000),
  calloutEur: z.number().min(0).max(1000),
  acceptsEmergencies: z.boolean(),
  priceFactor: z.number().refine((f) => (PRICE_FACTORS as readonly number[]).includes(f)),
});

/** Perfil e preços (ppSave). O guarda da BD só deixa mudar estes campos. */
export async function saveProfessionalProfile(input: z.input<typeof profileSchema>): Promise<ActionResult> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "services.err.invalid" };
  const pro = await getMyProfessional();
  if (!pro) return { ok: false, error: "services.err.notFound" };
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase
    .from("professionals")
    .update({
      hourly_rate_cents: Math.round(v.hourlyEur * 100),
      callout_cents: Math.round(v.calloutEur * 100),
      accepts_emergencies: v.acceptsEmergencies,
      price_factor: v.priceFactor,
    })
    .eq("id", pro.id);
  if (error) return { ok: false, error: errKey(error) };
  revalidateServices();
  return { ok: true };
}
