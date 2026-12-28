import { NextResponse, type NextRequest } from "next/server";
import { centsToCsv, toCsv } from "@easyhouse/shared";
import { getT } from "@/lib/i18n";
import { getExpenses, getMyPlan, getMyWorks } from "@/lib/site/data";
import { getCatalog } from "@/lib/catalog";

// GET /api/obra/despesas?obra=&cap=&tipo=&estado= — exportar despesas para CSV (Plano Pro, construtor da obra).
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const workId = sp.get("obra") ?? "";
  const [plan, works, t] = await Promise.all([getMyPlan(), getMyWorks(), getT()]);
  const cat = await getCatalog();
  const w = works.find((x) => x.work_id === workId);
  if (!w) return NextResponse.json({ error: "site.err.notFound" }, { status: 404 });
  if (!plan?.is_pro) return NextResponse.json({ error: "plan.err.proOnly" }, { status: 402 });
  const list = await getExpenses(workId, { chapter: sp.get("cap") ?? undefined, kind: sp.get("tipo") ?? undefined, status: sp.get("estado") ?? undefined });
  const csv = toCsv(
    [t("site.expense.date"), t("site.expense.supplier"), t("site.expense.nif"), t("site.expense.chapter"), t("site.expense.kind"),
      t("site.expense.net"), t("site.expense.vat"), t("site.expense.total"), t("site.expense.status")],
    list.map((e) => [e.spent_on, e.supplier, e.supplier_nif, cat.label("quote_chapters", e.chapter_key), cat.label("cost_categories", e.kind),
      centsToCsv(e.net_cents), centsToCsv(e.vat_cents), centsToCsv(e.total_cents), t(`site.expenseStatus.${e.status}`)]),
  );
  const name = `despesas-${w.title.normalize("NFD").replace(/[^\w]+/g, "-").toLowerCase().slice(0, 40)}.csv`;
  return new NextResponse(`﻿${csv}`, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" },
  });
}
