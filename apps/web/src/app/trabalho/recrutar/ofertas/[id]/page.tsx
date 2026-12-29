import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getT } from "@/lib/i18n";
import { getCatalog } from "@/lib/catalog";
import { getMyPlan, offerResponses, ownOffer, workersForOffer } from "@/lib/work/business";
import { contractLabel, payLabel, startLabel, tradesTitle } from "@/components/work/offer";
import { Tabs } from "@/components/ui/Tabs";
import { Badge, Badges } from "@/components/ui/Badge";
import { Note } from "@/components/ui/Note";
import { EmptyState } from "@/components/ui/EmptyState";
import { InviteButton, OfferStatusButtons, ResponseActions } from "@/components/work/BusinessActions";

// /trabalho/recrutar/ofertas/<id> — "Interessados" (cartões sem contactos + Quero falar → contacto → Contratado /
// Não avançou → Juntar à equipa da obra) e "Procurar pessoas" (Pro: workers_for_offer + Convidar, até 20 por dia).
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const tab = (await searchParams).tab === "procurar" ? "procurar" : "interessados";
  const [t, locale, cat, o, plan] = await Promise.all([getT(), getLocale(), getCatalog(), ownOffer(id), getMyPlan()]);
  if (!o) notFound();
  const base = `/trabalho/recrutar/ofertas/${o.id}`;
  const [responses, workers] = await Promise.all([
    tab === "interessados" ? offerResponses(o.id) : Promise.resolve([]),
    tab === "procurar" && plan?.is_pro ? workersForOffer(o.id) : Promise.resolve(null),
  ]);
  const card = (w: { short_name: string; trades: { key: string; years: number }[] | null; concelhos: string[]; whole_district: string | null; available_from: string | null; languages: string[]; driving_licence: string; safety_training: boolean; positive_references: number }) => (
    <>
      <div className="nm">{w.short_name}</div>
      <div className="meta">{(w.trades ?? []).map((x) => t("work.offer.reqYears", { label: cat.label("trades", x.key), n: x.years })).join(" · ")}</div>
      <div className="meta">{w.whole_district ? t("work.biz.wholeDistrict", { district: w.whole_district }) : w.concelhos.join(", ")}</div>
      <div className="meta">
        {w.available_from ? startLabel(t, locale, w.available_from) : "—"} · {w.languages.map((l) => String(cat.items("ui_languages").find((x) => x.key === l)?.extra.native_name ?? l)).join(", ")}
      </div>
      <Badges>
        {w.driving_licence !== "none" && <Badge>{t(`work.licence.${w.driving_licence}`)}</Badge>}
        {w.safety_training && <Badge tone="eco">{t("work.biz.safety")}</Badge>}
        {w.positive_references > 0 && <Badge tone="verified">{t("work.biz.references", { n: w.positive_references })}</Badge>}
      </Badges>
    </>
  );

  return (
    <>
      <p><Link href="/trabalho/recrutar/ofertas">← {t("tab.work.business.ofertas")}</Link></p>
      <h1>{tradesTitle(cat, t, o)}</h1>
      <p className="sub">{o.concelho_name} · {payLabel(t, locale, o)} · {contractLabel(t, o)} · {startLabel(t, locale, o.start_date)}</p>
      <Badges><Badge tone={o.status === "published" ? "verified" : o.status === "pending_review" ? "warn" : "neutral"}>{t(`work.biz.status.${o.status}`)}</Badge></Badges>
      {o.status === "pending_review" && <Note tone="warning">{t("work.biz.inReview")}</Note>}
      <OfferStatusButtons offerId={o.id} status={o.status} />
      <Tabs label={t("work.biz.offerTabs")} items={[
        { href: base, label: t("work.biz.tab.interessados", { n: o.responses }), current: tab === "interessados" },
        { href: `${base}?tab=procurar`, label: t("work.biz.tab.procurar"), current: tab === "procurar" },
      ]} />

      {tab === "interessados" && (responses.length === 0
        ? <EmptyState icon="inbox" title={t("work.biz.noResponses")} body={t("work.biz.noResponsesBody")} />
        : (
          <div className="list">
            {responses.map((r) => (
              <div key={r.response_id} className="card wcard" data-testid="work-response" data-status={r.status}>
                {card(r)}
                {r.origin === "invite" && <p className="meta">{t("work.biz.invited")}</p>}
                {r.contact && (
                  <p data-testid="worker-contact"><b>{r.contact.name}</b> · <a href={`tel:${r.contact.phone ?? ""}`}>{r.contact.phone}</a> · {r.contact.email}</p>
                )}
                <ResponseActions responseId={r.response_id} status={r.status} hiredConfirmed={Boolean(r.hired_confirmed_at)}
                  inCrew={r.in_crew} canJoinCrew={Boolean(plan?.has_site_management)} />
              </div>
            ))}
          </div>
        ))}

      {tab === "procurar" && (!plan?.is_pro ? (
        <EmptyState icon="lock" title={t("work.biz.proOnly")} body={t("work.biz.proOnlyBody")} />
      ) : (
        <>
          <p className="meta">{t("work.biz.invitesToday", { n: plan.invites_today, max: plan.invites_per_day })} · {t("work.biz.inviteShows")}</p>
          {(workers ?? []).length === 0 ? <EmptyState icon="users" title={t("work.biz.noWorkers")} /> : (
            <div className="list">
              {(workers ?? []).map((w) => (
                <div key={w.worker_id} className="card wcard" data-testid="work-candidate">
                  {card(w)}
                  {w.my_response_status
                    ? <p className="meta">{t("work.biz.alreadyResponded")}</p>
                    : <InviteButton offerId={o.id} workerId={w.worker_id} disabled={o.status !== "published" || plan.invites_today >= plan.invites_per_day} />}
                </div>
              ))}
            </div>
          )}
        </>
      ))}
    </>
  );
}
