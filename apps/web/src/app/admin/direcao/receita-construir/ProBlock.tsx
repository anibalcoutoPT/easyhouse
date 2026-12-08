import { getLocale, getT } from "@/lib/i18n";
import { getProSummary } from "@/lib/admin/build";
import { eur } from "@/lib/build/labels";
import { ProPrice } from "./ProPrice";

// Bloco "Plano Pro" da Receita Construir (só Direção): construtores Pro, em teste, em atraso, cancelados e MRR.
export async function ProBlock() {
  const [t, locale, s] = await Promise.all([getT(), getLocale(), getProSummary()]);
  if (!s) return null;
  return (
    <div className="panel" data-testid="pro-block">
      <h2>{t("admin.pro.title")}</h2>
      <div className="stats">
        <div className="stat"><b data-testid="pro-active">{s.pro_active}</b><span>{t("admin.pro.active")}</span></div>
        <div className="stat"><b data-testid="pro-trial">{s.pro_trial}</b><span>{t("admin.pro.trial")}</span></div>
        <div className="stat"><b>{s.pro_past_due}</b><span>{t("admin.pro.pastDue")}</span></div>
        <div className="stat"><b>{s.pro_canceled}</b><span>{t("admin.pro.canceled")}</span></div>
        <div className="stat"><b data-testid="pro-mrr">{eur(s.mrr_cents, locale)}</b><span>{t("admin.pro.mrr")}</span></div>
      </div>
      <p className="note">{t("admin.pro.note", { price: eur(s.price_cents, locale) })}</p>
      <ProPrice cents={s.price_cents} />
    </div>
  );
}
