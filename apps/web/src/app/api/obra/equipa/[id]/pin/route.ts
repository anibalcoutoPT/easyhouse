import { NextResponse } from "next/server";
import { clientFromRequest } from "@/lib/supabase/request";
import { resetCrewPin } from "@/lib/site/crew";

// Repor o PIN de uma pessoa da equipa (o PIN novo mostra-se uma vez; as sessões abertas terminam).
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, userId } = await clientFromRequest(request);
  if (!userId) return NextResponse.json({ error: "site.err.notFound" }, { status: 401 });
  const res = await resetCrewPin(supabase, userId, id);
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status ?? 400 });
  return NextResponse.json({ pin: res.pin });
}
