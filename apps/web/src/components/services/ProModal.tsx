"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { clientFee, effectivePrice, formatRating } from "@easyhouse/shared";
import { useLocale, useT } from "@/lib/i18n-client";
import { createClient } from "@/lib/supabase/client";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { Avatar } from "@/components/ui/Form";
import { eur, responseLabel, slotLabel } from "@/lib/services/labels";
import { createBooking } from "@/app/servicos/actions";
import type { ProfessionalCard } from "@/lib/services/data";
import { ProBadges } from "./bits";
import { useCatalog } from "@/lib/catalog-client";

// Perfil do profissional (proHTML) e formulário de marcação (bookForm) do protótipo, num só modal.
type Booking = { kind: "service"; serviceKey: string } | { kind: "visit" };

export function ProModal({ pro, feePct, prefill, userId, onClose }: {
  pro: ProfessionalCard;
  feePct: number;
  /** Texto inicial de "Descreva o problema" (problema + divisão escolhidos em Procurar). */
  prefill: string;
  userId: string;
  onClose: () => void;
}) {
  const t = useT();
  const cat = useCatalog();
  const locale = useLocale();
  const router = useRouter();
  const toast = useToast();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [slotId, setSlotId] = useState(pro.slots[0]?.id ?? "");
  const [desc, setDesc] = useState(prefill);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const services = pro.offers.map((o) => ({ key: o.service_key, price: effectivePrice(o.price_cents, pro.price_factor) }));
  const chosen = booking?.kind === "service"
    ? { label: cat.label("service_catalog", booking.serviceKey), price: services.find((s) => s.key === booking.serviceKey)?.price ?? 0 }
    : { label: t("services.visit"), price: pro.hourly_rate_cents };
  const base = chosen.price + pro.callout_cents;
  const fee = clientFee(base, feePct);

  const confirm = () =>
    start(async () => {
      setError("");
      if (desc.trim().length < 8) {
        setError(t("services.err.describe"));
        return;
      }
      if (!slotId) {
        setError(t("services.err.slotTaken"));
        return;
      }
      // Fotos (opcional) para o bucket privado fotos-servicos/<user_id>/…
      const photos: string[] = [];
      if (files.length) {
        const supabase = createClient();
        for (const f of files.slice(0, 6)) {
          const ext = (f.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
          const path = `${userId}/${crypto.randomUUID()}.${ext}`;
          const { error: upErr } = await supabase.storage.from("fotos-servicos").upload(path, f, { contentType: f.type });
          if (upErr) {
            setError(t("services.err.photo"));
            return;
          }
          photos.push(path);
        }
      }
      const res = await createBooking({
        professionalId: pro.id,
        kind: booking?.kind === "service" ? "service" : "visit",
        serviceKey: booking?.kind === "service" ? booking.serviceKey : undefined,
        slotId,
        description: desc,
        photos,
      });
      if (!res.ok) {
        setError(t(res.error as `${string}.${string}`));
        return;
      }
      toast(res.status === "confirmed" ? t("services.toast.bookedConfirmed") : t("services.toast.bookedRequested", { name: pro.name }));
      onClose();
      router.push("/servicos/cliente/servicos");
    });

  return (
    <Modal open onClose={onClose} closeLabel={t("common.close")} labelledBy="pro-title">
      {!booking ? (
        <>
          <div className="row" style={{ flexWrap: "nowrap" }}>
            <Avatar name={pro.name} />
            <div>
              <h1 id="pro-title" style={{ margin: 0 }}>{pro.name}</h1>
              <p className="meta" style={{ margin: 0 }}>
                {cat.label("service_categories", pro.category_key)} · {pro.municipality}, {pro.district}
              </p>
            </div>
          </div>
          <div style={{ margin: "12px 0" }}>
            <ProBadges active={pro.status === "active"} urgent={pro.accepts_emergencies} t={t} />
          </div>
          <div className="kv">
            <div>{t("services.rating")}<b>{pro.rating ? formatRating(pro.rating, locale) : "–"} ({pro.jobs_count})</b></div>
            <div>{t("services.respondsIn")}<b>{responseLabel(t, pro.response_minutes)}</b></div>
            <div>{t("services.hourCallout")}<b>{eur(pro.hourly_rate_cents, locale)} / {eur(pro.callout_cents, locale)}</b></div>
          </div>
          <h2 style={{ marginTop: 16 }}>{t("services.fixedPrices")}</h2>
          <div className="list">
            {services.map((s) => (
              <div className="item" key={s.key}>
                <div className="tx"><b>{cat.label("service_catalog", s.key)}</b></div>
                <b>{eur(s.price, locale)}</b>
                <button className="btn" type="button" onClick={() => setBooking({ kind: "service", serviceKey: s.key })}>
                  {t("services.book")}
                </button>
              </div>
            ))}
            <div className="item">
              <div className="tx">
                <b>{t("services.otherJob")}</b>
                <div className="meta">{t("services.otherJobMeta", { price: eur(pro.hourly_rate_cents, locale) })}</div>
              </div>
              <button className="btn ghost" type="button" onClick={() => setBooking({ kind: "visit" })}>
                {t("services.bookVisit")}
              </button>
            </div>
          </div>
          <h2 style={{ marginTop: 16 }}>{t("services.nextSlots")}</h2>
          <div className="slots">
            {pro.slots.length
              ? pro.slots.map((s) => <span className="bd" key={s.id}>{slotLabel(t, locale, s.starts_at)}</span>)
              : <span className="meta">{t("services.noSlots")}</span>}
          </div>
          <h2 style={{ marginTop: 16 }}>{t("services.reviews")}</h2>
          {pro.reviews.length ? (
            pro.reviews.map((r) => {
              const n = Math.round(Number(r.stars));
              return (
                <p key={r.id}>
                  <span className="stars" aria-label={t("services.starsAria", { n })}>{"★".repeat(n)}</span>{" "}
                  <b>{r.author_label ?? t("services.verifiedClient")}</b>: {r.body}
                  {r.reply && <><br /><span className="meta">{t("services.reply")}: {r.reply}</span></>}
                </p>
              );
            })
          ) : (
            <p className="meta">{t("services.noReviews")}</p>
          )}
        </>
      ) : (
        <>
          <h1 id="pro-title">{t("services.bookTitle", { name: pro.name })}</h1>
          <p className="sub">{chosen.label}</p>
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="f">{t("services.when")}</legend>
            <div className="slots" style={{ margin: "6px 0 12px" }}>
              {pro.slots.map((s) => (
                <label className="tog" key={s.id}>
                  <input type="radio" name="bk-q" value={s.id} checked={slotId === s.id} onChange={() => setSlotId(s.id)} />{" "}
                  {slotLabel(t, locale, s.starts_at)}
                </label>
              ))}
              {!pro.slots.length && <span className="meta">{t("services.noSlots")}</span>}
            </div>
          </fieldset>
          <label className="f">
            {t("services.describe")}
            <textarea value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={t("services.describePh")} />
          </label>
          <label className="f" style={{ marginTop: 10 }}>
            {t("services.photos")}
            <input type="file" accept="image/*" multiple onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
          </label>
          <div className="sum">
            <span>{chosen.label}</span><b>{eur(chosen.price, locale)}</b>
            <span>{t("services.callout")}</span><b>{eur(pro.callout_cents, locale)}</b>
            <span>{t("services.serviceFee", { pct: feePct })}</span><b>{eur(fee, locale)}</b>
            <span><b>{t("services.total")}</b></span><b>{eur(base + fee, locale)}</b>
          </div>
          <p className="note">{t("services.protectedNote")}</p>
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn" type="button" onClick={confirm} disabled={pending}>{t("services.confirmBooking")}</button>
            <button className="btn ghost" type="button" onClick={() => setBooking(null)}>{t("common.cancel")}</button>
            <span className="err" role="alert">{error}</span>
          </div>
        </>
      )}
    </Modal>
  );
}
