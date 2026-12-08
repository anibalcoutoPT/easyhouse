import Link from "next/link";
import { getLocale, getT } from "@/lib/i18n";
import { fdate } from "@/lib/build/labels";
import { getPartyWorks } from "@/lib/site/data";
import { EmptyState } from "@/components/ui/EmptyState";
import { PartyWorkPanel } from "./PartyWork";

// Página "Obras" da mediadora e da fiscal: lista das obras (com trabalhos a mais pendentes) e o painel da escolhida.
export async function PartyWorksPage({ searchParams, base }: { searchParams: Promise<{ obra?: string }>; base: string }) {
  const [{ obra }, t, locale, works] = await Promise.all([searchParams, getT(), getLocale(), getPartyWorks()]);
  const current = works.find((w) => w.work_id === obra) ?? works[0];
  return (
    <>
      <h1>{t("site.party.title")}</h1>
      <p className="sub">{t("site.party.sub")}</p>
      {works.length === 0 ? <EmptyState icon="build" title={t("site.party.none")} /> : (
        <div className="list">
          {works.map((w) => (
            <Link className="item" key={w.work_id} href={`${base}?obra=${w.work_id}`} aria-current={w.work_id === current?.work_id ? "page" : undefined} data-testid="party-work-item">
              <span className="tx">
                <b>{w.family_name}</b> · {w.title}
                <span className="meta" style={{ display: "block" }}>
                  {w.builder_name}{w.last_shared_diary ? ` · ${t("site.party.lastDiary", { day: fdate(w.last_shared_diary) })}` : ""}
                </span>
              </span>
              <span className="row">
                {w.stale_change_orders > 0 && <span className="bd bad">{t("site.extra.staleBadge")}</span>}
                {w.pending_change_orders > 0 && <span className="bd warn">{t("site.extra.pending", { n: w.pending_change_orders })}</span>}
              </span>
            </Link>
          ))}
        </div>
      )}
      {current && <PartyWorkPanel w={current} t={t} locale={locale} canDecide={false} />}
    </>
  );
}
