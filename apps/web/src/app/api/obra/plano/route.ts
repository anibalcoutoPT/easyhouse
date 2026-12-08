import { NextResponse } from "next/server";
import { z } from "zod";
import { clientFromRequest } from "@/lib/supabase/request";
import { planMode, runPlanAction } from "@/lib/site/plan";

// POST /api/obra/plano { action } — Plano Pro do construtor (web e app).
//  start: Checkout (Stripe) ou "Ativar Pro (teste)"; manage: Customer Portal (Stripe) ou cancelar (simulado);
//  fail / pay: só na simulação, para experimentar "Pagamento em atraso" e voltar a "Ativa".
const body = z.object({ action: z.enum(["start", "manage", "cancel", "fail", "pay"]) });

export async function POST(request: Request) {
  const { supabase, userId } = await clientFromRequest(request);
  if (!userId) return NextResponse.json({ error: "site.err.notFound" }, { status: 401 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "plan.err.invalid" }, { status: 400 });
  if (["fail", "pay", "cancel"].includes(parsed.data.action) && planMode() === "stripe") {
    return NextResponse.json({ error: "plan.err.invalid" }, { status: 400 });
  }
  const { data: user } = await supabase.auth.getUser();
  const origin = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
  try {
    const r = await runPlanAction(supabase, userId, user.user?.email ?? null, parsed.data.action, origin);
    return r.ok ? NextResponse.json({ ...r, mode: planMode() }) : NextResponse.json({ error: r.error }, { status: r.status });
  } catch {
    return NextResponse.json({ error: "plan.err.generic" }, { status: 502 });
  }
}

export async function GET() {
  return NextResponse.json({ mode: planMode() });
}
