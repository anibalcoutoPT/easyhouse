/* eslint-disable @next/next/no-img-element -- fotos privadas com URLs assinados de 30 min: o otimizador do Next não os serve */
import { formatEur, type Catalog } from "@easyhouse/shared";
import type { T } from "@/lib/i18n";
import { getCatalog } from "@/lib/catalog";
import { fdate } from "@/lib/build/labels";
import { getDiary, type ChangeOrder } from "@/lib/site/data";
import { EmptyState } from "@/components/ui/EmptyState";

// Listas partilhadas entre construtor, família, mediadora e fiscal: trabalhos a mais e diário.
// O que cada um vê já vem filtrado pela BD (RLS): a família só recebe o diário partilhado e as fotos escolhidas.

export function ChangeOrderList({ items, urls, t, cat, locale, actions }: {
  items: ChangeOrder[];
  urls: Record<string, string>;
  t: T;
  cat: Catalog;
  locale: string;
  actions?: (id: string) => React.ReactNode;
}) {
  if (items.length === 0) return <EmptyState icon="doc" title={t("site.extra.none")} />;
  const badge = { draft: "bd", sent: "bd warn", approved: "bd eco", refused: "bd bad" } as const;
  return (
    <div className="list" data-testid="change-orders">
      {items.map((c) => (
        <div className="item entry" key={c.id} data-testid="change-order">
          {c.photo_path && urls[c.photo_path] ? <img src={urls[c.photo_path]} alt="" /> : <span />}
          <div className="tx">
            <div className="row"><span className={badge[c.status]} data-testid="co-status">{t(`site.extra.status.${c.status}`)}</span><b>{formatEur(c.amount_cents, locale)}</b></div>
            <p><b>{c.description}</b></p>
            <p className="meta">{t("site.extra.days", { n: c.extra_days })} · {cat.label("quote_chapters", c.chapter_key)}{c.sent_at ? ` · ${fdate(c.sent_at)}` : ""}</p>
            {c.refusal_reason && <p className="err">{c.refusal_reason}</p>}
            {actions?.(c.id)}
          </div>
        </div>
      ))}
    </div>
  );
}

export async function DiaryList({ workId, t, showPrivate }: { workId: string; t: T; showPrivate: boolean }) {
  const { days, urls } = await getDiary(workId);
  if (days.length === 0) return <EmptyState icon="doc" title={t("site.diary.none")} />;
  return (
    <div className="list" data-testid="diary-list">
      {days.map((d) => (
        <div className="item" key={d.id}>
          <div className="tx">
            <div className="row"><b>{fdate(d.day)}</b>{showPrivate && <span className={d.shared_with_family ? "bd eco" : "bd"}>{t(d.shared_with_family ? "site.diary.photoShared" : "site.diary.photoPrivate")}</span>}</div>
            {d.work_done && <p style={{ whiteSpace: "pre-line" }}>{d.work_done}</p>}
            {d.who_present && <p className="meta">{t("site.diary.who")}: {d.who_present}</p>}
            {d.problems && <p className="meta">{t("site.diary.problems")}: {d.problems}</p>}
            <div className="thumbs">
              {d.photos.filter((p) => showPrivate || p.shared).map((p) => urls[p.photo_path] && <img key={p.photo_path} className="thumb" src={urls[p.photo_path]} alt="" />)}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

