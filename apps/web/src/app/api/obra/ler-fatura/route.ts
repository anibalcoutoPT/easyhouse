import { NextResponse } from "next/server";
import { z } from "zod";
import { clientFromRequest } from "@/lib/supabase/request";
import { mediaTypeFor, readInvoice } from "@/lib/site/invoice-ai";

// POST /api/obra/ler-fatura { workId, path } — lê a fatura já enviada para o Storage "faturas-obra".
// Web (cookies) e app (Bearer). Só o construtor da obra (RLS: a foto e my_works) e só no Plano Pro (my_plan).
// Responde sempre 200 com { reading, mode, reason }: sem leitura, o formulário fica para preencher à mão.
const MAX_BYTES = 10 * 1024 * 1024;
const body = z.object({ workId: z.string().uuid(), path: z.string().min(40).max(300) });

export async function POST(request: Request) {
  const { supabase, userId } = await clientFromRequest(request);
  if (!userId) return NextResponse.json({ error: "site.err.notFound" }, { status: 401 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !parsed.data.path.startsWith(`${parsed.data.workId}/`)) {
    return NextResponse.json({ error: "site.err.invalid" }, { status: 400 });
  }
  const { workId, path } = parsed.data;

  const [{ data: works }, { data: plan }] = await Promise.all([supabase.rpc("my_works"), supabase.rpc("my_plan")]);
  if (!((works ?? []) as { work_id: string }[]).some((w) => w.work_id === workId)) {
    return NextResponse.json({ error: "site.err.notFound" }, { status: 404 });
  }
  const isPro = Boolean((Array.isArray(plan) ? plan[0] : plan)?.is_pro);
  if (!isPro) return NextResponse.json({ reading: null, mode: "manual", reason: "pro" });

  const mediaType = mediaTypeFor(path);
  if (!mediaType) return NextResponse.json({ reading: null, mode: "manual", reason: "type" });
  const { data: file, error } = await supabase.storage.from("faturas-obra").download(path);
  if (error || !file) return NextResponse.json({ error: "site.err.notFound" }, { status: 404 });
  if (file.size > MAX_BYTES) return NextResponse.json({ reading: null, mode: "manual", reason: "type" });

  return NextResponse.json(await readInvoice(await file.arrayBuffer(), mediaType));
}
