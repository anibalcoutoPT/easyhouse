import Link from "next/link";
import { contractLabel, payLabel, startLabel, tradesTitle, type Catalog } from "@easyhouse/shared";
export { contractLabel, payLabel, requirementLabels, startLabel, tradesTitle } from "@easyhouse/shared";
import type { OfferRow } from "@easyhouse/shared";
import { Badge, Badges } from "@/components/ui/Badge";

// Cartão e campos de uma oferta de trabalho, na língua de quem vê (os nomes vêm das listas; as notas não se traduzem).
type T = (key: `${string}.${string}`, vars?: Record<string, string | number>) => string;

export function OfferCard({ o, t, cat, locale, href }: { o: OfferRow; t: T; cat: Catalog; locale: string; href: string }) {
  return (
    <Link href={href} className="card wcard" data-testid="work-offer" data-kind={o.kind}>
      <div className="nm">{tradesTitle(cat, t, o)}</div>
      <div className="meta">{o.concelho_name} · {o.district_name}</div>
      <div className="wpay">{payLabel(t, locale, o)}</div>
      <div className="meta">{contractLabel(t, o)} · {startLabel(t, locale, o.start_date)}</div>
      <Badges>
        {o.include_keys.map((k) => <Badge key={k}>{cat.label("job_includes", k)}</Badge>)}
        <Badge tone="verified">{t("work.offer.verified")}</Badge>
        {o.my_response_status && <Badge tone="guarantee">{t("work.offer.applied")}</Badge>}
      </Badges>
    </Link>
  );
}

