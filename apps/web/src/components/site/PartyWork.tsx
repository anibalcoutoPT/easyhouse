import type { T } from "@/lib/i18n";
import { getCatalog } from "@/lib/catalog";
import { getChangeOrders, type PartyWork } from "@/lib/site/data";
import { ChangeOrderList, DiaryList } from "./lists";
import { ChangeOrderDecision } from "./Decision";

// Família, mediadora e fiscal (ecrãs 10 e 11): trabalhos a mais enviados e diário partilhado de uma obra.
// Só a família decide (decide_change_order verifica-o na BD). Nunca há custos internos: as leituras passam pelo RLS.
export async function PartyWorkPanel({ w, t, locale, canDecide }: { w: PartyWork; t: T; locale: string; canDecide: boolean }) {
  const [{ items, urls }, cat] = await Promise.all([getChangeOrders(w.work_id), getCatalog()]);
  return (
    <div className="two" style={{ marginTop: 16 }} data-testid="party-work">
      <div className="panel">
        <h2>{t("site.extra.title")}</h2>
        {w.stale_change_orders > 0 && !canDecide && <p className="alert-line" data-testid="co-stale">{t("site.extra.stale", { n: w.stale_change_orders })}</p>}
        {canDecide && w.pending_change_orders > 0 && <p className="meta">{t("site.extra.familyLead")}</p>}
        <ChangeOrderList items={items} urls={urls} t={t} cat={cat} locale={locale}
          actions={canDecide ? (id) => (items.find((c) => c.id === id)?.status === "sent" ? <ChangeOrderDecision id={id} /> : null) : undefined} />
      </div>
      <div className="panel">
        <h2>{t("site.diary.familyTitle")}</h2>
        <DiaryList workId={w.work_id} t={t} showPrivate={false} />
      </div>
    </div>
  );
}
