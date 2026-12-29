import Link from "next/link";
import { getLocale, getT } from "@/lib/i18n";
import { getCatalog } from "@/lib/catalog";
import { canSeeSubcontracts, offersForMe } from "@/lib/work/data";
import { OfferCard } from "@/components/work/offer";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";

// /trabalho/procuro/ofertas — Ofertas para mim (offers_for_me). O filtro Emprego / Subempreitada só aparece a
// quem trabalha por conta própria com verificação e IMPIC.
export default async function Page({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  const sp = await searchParams;
  const [t, locale, cat, offers, canSub] = await Promise.all([getT(), getLocale(), getCatalog(), offersForMe(), canSeeSubcontracts()]);
  const kind = canSub && (sp.tipo === "emprego" || sp.tipo === "subempreitada") ? sp.tipo : null;
  const shown = offers.filter((o) => !kind || (kind === "emprego" ? o.kind === "employment" : o.kind === "subcontract"));
  return (
    <>
      <h1>{t("tab.work.worker.ofertas")}</h1>
      <p className="sub">{t("work.offers.sub")}</p>
      {canSub && (
        <div className="chips" role="group" aria-label={t("work.offers.filter")}>
          <Link className="chip" href="/trabalho/procuro/ofertas" aria-pressed={!kind}>{t("work.offers.all")}</Link>
          <Link className="chip" href="?tipo=emprego" aria-pressed={kind === "emprego"}>{t("work.offers.employment")}</Link>
          <Link className="chip" href="?tipo=subempreitada" aria-pressed={kind === "subempreitada"}>{t("work.offers.subcontract")}</Link>
        </div>
      )}
      {shown.length ? (
        <div className="grid">
          {shown.map((o) => <OfferCard key={o.id} o={o} t={t} cat={cat} locale={locale} href={`/trabalho/procuro/ofertas/${o.id}`} />)}
        </div>
      ) : (
        <EmptyState icon="search" level={2} title={t("work.offers.none")} body={t("work.offers.noneBody")}>
          <Button variant="ghost" href="/trabalho/procuro/cv">{t("work.offers.editCv")}</Button>
        </EmptyState>
      )}
    </>
  );
}
