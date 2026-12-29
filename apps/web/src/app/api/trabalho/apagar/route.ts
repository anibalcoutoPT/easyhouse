import { NextResponse } from "next/server";
import { clientFromRequest } from "@/lib/supabase/request";
import { deleteWorkerData } from "@/lib/work/delete";

// POST /api/trabalho/apagar { confirmation: "delete" } — "Apagar tudo" pedido pela app (sessão no cabeçalho Bearer).
// A conta só é apagada no servidor (service role); a web usa a server action deleteEverything com a mesma função.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { confirmation?: string } | null;
  if (body?.confirmation !== "delete") return NextResponse.json({ error: "work.err.invalid" }, { status: 400 });
  const { supabase, userId } = await clientFromRequest(request);
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data: isSuper } = await supabase.rpc("is_superadmin");
  const res = await deleteWorkerData(supabase, userId, Boolean(isSuper));
  if (!res.ok) return NextResponse.json({ error: res.error.message?.match(/work\.err\.[A-Za-z]+/)?.[0] ?? "work.err.generic" }, { status: 400 });
  return NextResponse.json({ ok: true, accountDeleted: res.accountDeleted });
}
