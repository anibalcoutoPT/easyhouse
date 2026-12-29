import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { canActAsAreaAdmin } from "@/lib/admin/guard";

// CSV anual de colocações para o IEFP (mínimo: NIPC, empresa, ofício, concelho, tipo de contrato, data de início).
// Sem dados da pessoa contratada. Papel verificado aqui e na função da BD (que regista a exportação em audit_log).
const csvCell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function GET(req: NextRequest) {
  const year = Number(req.nextUrl.searchParams.get("year"));
  if (!Number.isInteger(year) || year < 2020 || year > 2100) return NextResponse.json({ error: "work.err.invalid" }, { status: 400 });
  if (!(await canActAsAreaAdmin("build"))) return NextResponse.json({ error: "work.err.forbidden" }, { status: 403 });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("work_iefp_placements", { p_year: year });
  if (error) return NextResponse.json({ error: "work.err.forbidden" }, { status: 403 });
  const header = ["nipc", "company", "trade", "concelho", "contract_type", "start_date"];
  const lines = [header.join(";"), ...((data ?? []) as Record<string, unknown>[]).map((r) => header.map((h) => csvCell(r[h])).join(";"))];
  return new NextResponse("﻿" + lines.join("\n") + "\n", {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="iefp-colocacoes-${year}.csv"` },
  });
}
