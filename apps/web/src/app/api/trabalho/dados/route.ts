import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// GET /api/trabalho/dados — "Descarregar os meus dados" (RGPD): um ficheiro JSON com o que a plataforma guarda
// sobre quem procura trabalho. Usa a sessão da pessoa (work_my_data só devolve os dados dela).
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data, error } = await supabase.rpc("work_my_data");
  if (error) return NextResponse.json({ error: "server" }, { status: 500 });
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="easyhouse-trabalho-${new Date().toISOString().slice(0, 10)}.json"`,
      "cache-control": "no-store",
    },
  });
}
