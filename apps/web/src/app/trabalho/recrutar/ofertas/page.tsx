import Link from "next/link";
import { getLocale, getT } from "@/lib/i18n";
import { getCatalog } from "@/lib/catalog";
import { getMyBusinessProfile } from "@/lib/work/data";
import { getMyPlan, myOffers } from "@/lib/work/business";
import { payLabel, startLabel, tradesTitle } from "@/components/work/offer";
import { VerificationState } from "@/components/work/VerificationState";
import { Badge, Badges } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";

// /trabalho/recrutar/ofertas — as minhas ofertas, com o estado, os interessados e o plano.
const TONE = { published: "verified", pending_review: "warn", paused: "neutral", closed: "neutral", rejected: "bad", draft: "neutral" } as const;

export default async function Page() {
  const [t, locale, cat, profile, plan, offers] = await Promise.all([getT(), getLocale(), getCatalog(), getMyBusinessProfile(), getMyPlan(), myOffers()]);
  return (
    <>
      <h1>{t("tab.work.business.ofertas")}</h1>
      {profile && <VerificationState profile={profile} />}
      {plan && (
        <p className="meta" data-testid="work-plan">
          {t("work.biz.activeOffers", { n: plan.active_offers, max: plan.max_offers })} · {plan.is_pro ? t("work.biz.pro") : t("work.biz.free")}
        </p>
      )}
      <p><Button href="/trabalho/recrutar/nova">{t("tab.work.business.nova")}</Button></p>
      {offers.length === 0 ? (
        <EmptyState icon="doc" title={t("work.biz.noOffers")} body={t("work.biz.noOffersBody")} />
      ) : (
        <div className="list">
          {offers.map((o) => (
            <Link key={o.id} href={`/trabalho/recrutar/ofertas/${o.id}`} className="card wcard" data-testid="own-offer" data-status={o.status}>
              <div className="nm">{tradesTitle(cat, t, o)}</div>
              <div className="meta">{o.concelho_name} · {o.district_name} · {startLabel(t, locale, o.start_date)}</div>
              <div className="wpay">{payLabel(t, locale, o)}</div>
              <Badges>
                <Badge tone={TONE[o.status]}>{t(`work.biz.status.${o.status}`)}</Badge>
                <Badge>{t("work.biz.interested", { n: o.responses })}</Badge>
                {o.new_responses > 0 && <Badge tone="guarantee">{t("work.biz.newInterested", { n: o.new_responses })}</Badge>}
              </Badges>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
