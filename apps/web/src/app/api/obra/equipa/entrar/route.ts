import { NextResponse } from "next/server";
import { requestIp } from "@/lib/supabase/request";
import { crewLogin } from "@/lib/site/crew";

// Entrada da equipa na app: "Sou da equipa de obra" → código do construtor + PIN.
// Limite: 5 falhas por código e 10 por IP em 15 minutos. Devolve a sessão Supabase (a app faz setSession).
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const res = await crewLogin(body, requestIp(request));
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status ?? 400 });
  return NextResponse.json({ access_token: res.access_token, refresh_token: res.refresh_token, expires_at: res.expires_at });
}
