import Link from "next/link";
import { notFound } from "next/navigation";
import { OFFICIAL_LINKS, responseState } from "@easyhouse/shared";
import { getLocale, getT } from "@/lib/i18n";
import { getCatalog } from "@/lib/catalog";
import { offerDetail } from "@/lib/work/data";
import { contractLabel, payLabel, requirementLabels, startLabel, tradesTitle } from "@/components/work/offer";
import { InterestButton, ReportButton } from "@/components/work/WorkerActions";
import { KeyValueTable } from "@/components/ui/Table";
import { Badge, Badges } from "@/components/ui/Badge";
import { Note } from "@/components/ui/Note";

// /trabalho/procuro/ofertas/<id> — detalhe: campos estruturados na língua da pessoa, notas no original
// ("Escrito pela empresa"), quem é a empresa (dados legais e link para a pesquisa do IMPIC), Tenho interesse, Denunciar.
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [t, locale, cat, o] = await Promise.all([getT(), getLocale(), getCatalog(), offerDetail(id)]);
  if (!o) notFound();
  const reqs = requirementLabels(cat, t, o.requirements);
  const verifiedOn = o.verified_at ? new Date(o.verified_at).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" }) : "";
  const open = o.status === "published" && o.business_valid;
  return (
    <>
      <p><Link href="/trabalho/procuro/ofertas">← {t("tab.work.worker.ofertas")}</Link></p>
      <h1>{tradesTitle(cat, t, o)}</h1>
      <p className="sub">{o.concelho_name} · {o.district_name}</p>
      <div className="wdetail">
        <div>
          <KeyValueTable rows={[
            { label: t("work.offer.f.kind"), value: o.kind === "employment" ? t("work.offers.employment") : t("work.offers.subcontract") },
            { label: t("work.offer.f.pay"), value: payLabel(t, locale, o) },
            { label: t("work.offer.f.contract"), value: contractLabel(t, o) },
            { label: t("work.offer.f.start"), value: startLabel(t, locale, o.start_date) },
            { label: t("work.offer.f.place"), value: `${o.concelho_name}, ${o.district_name}` },
            { label: t("work.offer.f.includes"), value: o.include_keys.length ? o.include_keys.map((k) => cat.label("job_includes", k)).join(", ") : "—" },
            { label: t("work.offer.f.requirements"), value: reqs.length ? reqs.join(", ") : "—" },
          ]} />
          {o.notes && (
            <div className="panel" style={{ marginTop: 14 }}>
              <h2>{t("work.offer.notes")}</h2>
              <p lang="pt-PT" style={{ whiteSpace: "pre-line" }}>{o.notes}</p>
              <p className="meta">{t("work.offer.notesByCompany")}</p>
            </div>
          )}
        </div>
        <aside className="panel" data-testid="company-block">
          <h2>{t("work.offer.company")}</h2>
          <KeyValueTable rows={[
            { label: t("work.offer.legalName"), value: o.business_name },
            { label: t("work.offer.nipc"), value: o.business_nif },
            { label: t("work.offer.impic"), value: o.impic_number ? `${o.impic_number} (${t(`work.impic.${o.impic_kind}`)})` : "—" },
          ]} />
          <Badges>
            {o.business_valid ? <Badge tone="verified">{t("work.offer.verifiedOn", { date: verifiedOn })}</Badge> : <Badge tone="warn">{t("work.offer.notVerified")}</Badge>}
          </Badges>
          <p className="meta"><a href={OFFICIAL_LINKS.impicSearch} target="_blank" rel="noopener noreferrer">{t("work.offer.impicLink")}</a></p>
        </aside>
      </div>
      <div className="row" style={{ marginTop: 18 }}>
        {o.my_response_status ? (
          <Note>
            {t(`work.app.state.${responseState(o.my_response_status, Boolean(o.my_hired_confirmed_at))}`)} ·{" "}
            <Link href="/trabalho/procuro/candidaturas">{t("tab.work.worker.candidaturas")}</Link>
          </Note>
        ) : open ? (
          <InterestButton offerId={o.id} company={o.business_name} />
        ) : (
          <Note>{t("work.offer.closed")}</Note>
        )}
        <ReportButton targetKind="offer" targetId={o.id} />
      </div>
    </>
  );
}
