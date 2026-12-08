import { NextResponse } from "next/server";
import { flushPush, pushSecretOk } from "@/lib/site/push";

// POST /api/push/enviar — chamado pela BD (pg_net, a cada aviso novo e a cada 5 minutos pelo pg_cron) com o
// cabeçalho x-push-secret. Envia os avisos ainda por enviar. Não aceita pedidos de utilizadores.
export async function POST(request: Request) {
  if (!pushSecretOk(request.headers.get("x-push-secret"))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  return NextResponse.json(await flushPush());
}
