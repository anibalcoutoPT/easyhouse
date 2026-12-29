import { NextResponse } from "next/server";
import { isLocale } from "@easyhouse/i18n";
import { clientFromRequest } from "@/lib/supabase/request";
import { registerWorker } from "@/lib/work/onboarding";

// POST /api/trabalho/registo — fim do percurso "Procuro trabalho" pedido pela app. Com sessão (Bearer), junta o CV
// à conta; sem sessão, cria a conta e o CV (a app entra a seguir com a palavra-passe). Mesma função da web.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { locale?: string } | null;
  if (!body) return NextResponse.json({ ok: false, error: "work.err.invalid" }, { status: 400 });
  const { supabase, userId } = await clientFromRequest(request);
  const locale = isLocale(body.locale) ? body.locale : "pt-PT";
  const res = await registerWorker(supabase, userId, body, locale);
  if (!res.ok) return NextResponse.json(res, { status: 400 });
  return NextResponse.json({ ok: true, confirmEmail: !res.hasSession });
}
