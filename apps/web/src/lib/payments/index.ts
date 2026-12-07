import "server-only";
import Stripe from "stripe";
import { splitServicePayment } from "@easyhouse/shared";
import { createServiceClient } from "@/lib/supabase/server";
import { getFees } from "@/lib/services/data";

// Pagamentos de Serviços (docs/06): cobrar ao marcar → valor fica na plataforma → o cliente confirma
// "Trabalho feito" → transferência para o profissional menos a comissão; a taxa de serviço fica na plataforma.
//
// Dois modos, escolhidos pela presença de STRIPE_SECRET_KEY em .env.local:
//  * simulated — sem chaves: calcula a divisão com splitServicePayment e marca como pago (sem dinheiro real).
//  * stripe    — Stripe Connect (modo teste): PaymentIntent na marcação (createBookingPaymentIntent),
//                transferência para a conta ligada do profissional ao libertar (releaseBookingPayment).

export type PaymentsMode = "simulated" | "stripe";

export function paymentsMode(): PaymentsMode {
  return process.env.STRIPE_SECRET_KEY ? "stripe" : "simulated";
}

let stripeClient: Stripe | null = null;
function stripe(): Stripe {
  stripeClient ??= new Stripe(process.env.STRIPE_SECRET_KEY!);
  return stripeClient;
}

/**
 * Stripe: cria o PaymentIntent do valor total pago pelo cliente (preço + deslocação + taxa de serviço).
 * O dinheiro fica na plataforma (separate charges and transfers) até o cliente confirmar.
 * Devolve o client_secret para o Payment Element; no modo simulado devolve null.
 */
export async function createBookingPaymentIntent(bookingId: string): Promise<string | null> {
  if (paymentsMode() !== "stripe") return null;
  const admin = createServiceClient();
  const { data: b } = await admin
    .from("bookings")
    .select("id, client_id, price_cents, callout_cents")
    .eq("id", bookingId)
    .single();
  if (!b) throw new Error("services.err.notFound");
  const split = splitServicePayment(b.price_cents + b.callout_cents, await getFees());
  const intent = await stripe().paymentIntents.create(
    {
      amount: split.clientPays,
      currency: "eur",
      automatic_payment_methods: { enabled: true },
      transfer_group: `booking_${b.id}`,
      metadata: { booking_id: b.id, client_id: b.client_id },
    },
    { idempotencyKey: `booking-pi-${b.id}` },
  );
  await admin.from("bookings").update({ payment_intent_id: intent.id }).eq("id", b.id);
  return intent.client_secret;
}

/**
 * "Confirmar e libertar pagamento". Só depois de "Trabalho concluído" (a BD volta a verificar).
 * `userId` tem de ser o cliente da marcação: a função mark_booking_paid recusa outro.
 */
export async function releaseBookingPayment(bookingId: string, userId: string): Promise<void> {
  const admin = createServiceClient();
  const { data: b } = await admin
    .from("bookings")
    .select("id, client_id, status, price_cents, callout_cents, payment_intent_id, professional:professionals(stripe_account_id)")
    .eq("id", bookingId)
    .single();
  if (!b || b.client_id !== userId) throw new Error("services.err.notFound");
  if (b.status !== "done") throw new Error("services.err.transition");

  const split = splitServicePayment(b.price_cents + b.callout_cents, await getFees());
  const mode = paymentsMode();
  let paymentIntentId: string | null = null;

  if (mode === "stripe") {
    const pro = b.professional as unknown as { stripe_account_id: string | null } | { stripe_account_id: string | null }[] | null;
    const destination = (Array.isArray(pro) ? pro[0] : pro)?.stripe_account_id;
    if (!b.payment_intent_id) throw new Error("services.err.paymentMissing");
    const intent = await stripe().paymentIntents.retrieve(b.payment_intent_id);
    if (intent.status !== "succeeded") throw new Error("services.err.paymentMissing");
    if (!destination) throw new Error("services.err.payoutAccount");
    await stripe().transfers.create(
      {
        amount: split.professionalReceives,
        currency: "eur",
        destination,
        transfer_group: `booking_${b.id}`,
        source_transaction: typeof intent.latest_charge === "string" ? intent.latest_charge : undefined,
      },
      { idempotencyKey: `booking-transfer-${b.id}` },
    );
    paymentIntentId = intent.id;
  }

  const clientFeeCents = split.clientPays - (b.price_cents + b.callout_cents);
  const { error } = await admin.rpc("mark_booking_paid", {
    p_booking_id: b.id,
    p_actor_id: userId,
    p_mode: mode,
    p_service_fee_cents: clientFeeCents,
    p_commission_cents: split.platformFee - clientFeeCents,
    p_payout_cents: split.professionalReceives,
    p_payment_intent_id: paymentIntentId ?? undefined,
  });
  if (error) throw new Error(error.message);
}
