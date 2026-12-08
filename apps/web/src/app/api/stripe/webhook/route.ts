import Stripe from "stripe";
import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { handleProEvent } from "@/lib/site/plan";

// Webhook do Stripe (só ativo quando há chaves no .env.local; sem chaves os pagamentos são simulados).
// Teste local: stripe listen --forward-to localhost:3000/api/stripe/webhook
//  * payment_intent.succeeded — o cliente pagou ao marcar: guarda o PaymentIntent na marcação e regista em audit_log.
//    O dinheiro fica na plataforma; a transferência ao profissional acontece em "Confirmar e libertar pagamento".
//  * account.updated — conta Connect do profissional (onboarding Express): guarda o id quando fica ativa.
//  * Plano Pro (Stripe Billing): checkout.session.completed, invoice.paid, invoice.payment_failed,
//    customer.subscription.updated/deleted → builder_subscriptions (lib/site/plan.ts).
export async function POST(request: Request) {
  if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "stripe não configurado" }, { status: 404 });
  }
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "sem assinatura" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await request.text(), signature, process.env.STRIPE_WEBHOOK_SECRET);
  } catch {
    return NextResponse.json({ error: "assinatura inválida" }, { status: 400 });
  }

  if (await handleProEvent(event)) return NextResponse.json({ received: true });

  const admin = createServiceClient();
  switch (event.type) {
    case "payment_intent.succeeded": {
      const intent = event.data.object;
      const bookingId = intent.metadata?.booking_id;
      if (bookingId) {
        await admin.from("bookings").update({ payment_intent_id: intent.id }).eq("id", bookingId);
        await admin.from("audit_log").insert({
          actor_id: intent.metadata?.client_id ?? null,
          action: "payment_held",
          entity: "bookings",
          entity_id: bookingId,
          after: { payment_intent_id: intent.id, amount: intent.amount },
        });
      }
      break;
    }
    case "account.updated": {
      const account = event.data.object;
      const professionalId = account.metadata?.professional_id;
      if (professionalId && account.charges_enabled) {
        await admin.from("professionals").update({ stripe_account_id: account.id }).eq("id", professionalId);
      }
      break;
    }
  }

  return NextResponse.json({ received: true });
}
