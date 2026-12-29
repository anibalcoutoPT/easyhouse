import type { Catalog } from "@easyhouse/shared";
import { Avatar } from "@/components/ui/Form";
import { eur, responseLabel, slotLabel } from "@/lib/services/labels";
import type { ProfessionalCard } from "@/lib/services/data";
import { ProBadges, Stars } from "./bits";

type T = (key: `${string}.${string}`, vars?: Record<string, string | number>) => string;

/** pcard(p) do protótipo. `onOpen` ausente = pré-visualização (Perfil e preços). */
export function ProCard({ pro, t, cat, locale, onOpen }: { pro: ProfessionalCard; t: T; cat: Catalog; locale: string; onOpen?: () => void }) {
  return (
    <article className="card">
      <div className="row" style={{ flexWrap: "nowrap" }}>
        <Avatar name={pro.name} small />
        <div>
          <div className="nm">{pro.name}</div>
          <div className="meta">{cat.label("service_categories", pro.category_key)} · {pro.municipality}</div>
        </div>
      </div>
      <ProBadges active={pro.status === "active"} urgent={pro.accepts_emergencies} t={t} />
      <div className="row">
        <Stars rating={pro.rating} locale={locale} t={t} />
        <span className="meta">{t("services.jobsResponds", { n: pro.jobs_count, resp: responseLabel(t, pro.response_minutes) })}</span>
      </div>
      <div className="kv">
        <div>{t("services.hour")}<b>{eur(pro.hourly_rate_cents, locale)}</b></div>
        <div>{t("services.callout")}<b>{eur(pro.callout_cents, locale)}</b></div>
        <div>{t("services.slot")}<b>{pro.slots[0] ? slotLabel(t, locale, pro.slots[0].starts_at) : "—"}</b></div>
      </div>
      <div className="row">
        <button className="btn" type="button" onClick={onOpen} disabled={!onOpen}>{t("services.viewAndBook")}</button>
      </div>
    </article>
  );
}
