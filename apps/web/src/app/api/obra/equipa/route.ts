import { NextResponse } from "next/server";
import { clientFromRequest } from "@/lib/supabase/request";
import { createCrewMember } from "@/lib/site/crew";

// "A minha equipa" → Criar pessoa (web e app). Só gestores do construtor; a conta é criada com a service role.
// Devolve o PIN UMA vez para o construtor o dar à pessoa.
export async function POST(request: Request) {
  const { supabase, userId } = await clientFromRequest(request);
  if (!userId) return NextResponse.json({ error: "site.err.notFound" }, { status: 401 });
  const body = await request.json().catch(() => null);
  const res = await createCrewMember(supabase, userId, body ?? {});
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status ?? 400 });
  return NextResponse.json({ id: res.id, pin: res.pin, teamCode: res.teamCode });
}
