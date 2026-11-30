import Stripe from "stripe";
import { NextResponse } from "next/server";

// Webhook do Stripe. Fase 1: marcar marcações como pagas; Fase 5: etapas da Casa Garantida.
// Teste local: stripe listen --forward-to localhost:3000/api/stripe/webhook
export async function POST(request: Request) {
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "sem assinatura" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await request.text(), signature, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return NextResponse.json({ error: "assinatura inválida" }, { status: 400 });
  }

  switch (event.type) {
    case "payment_intent.succeeded":
      // TODO Fase 1: atualizar bookings.status = 'paid' com createServiceClient() e escrever em audit_log
      break;
    case "account.updated":
      // TODO Fase 1: marcar a conta Connect do profissional como ativa
      break;
  }

  return NextResponse.json({ received: true });
}
