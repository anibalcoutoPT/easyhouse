import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { clientFee, effectivePrice, formatRating } from "@easyhouse/shared";
import type { ProfessionalCard } from "@/lib/data/services";
import { eur, responseLabel, slotLabel } from "@/lib/data/services-labels";
import { createBooking } from "@/lib/actions/services";
import { pickImages, uniqueName, uploadFile, EXT, type PickedFile } from "@/lib/upload";
import { useI18n } from "@/lib/i18n";
import { useMe } from "@/lib/session";
import { Sheet } from "@/components/Sheet";
import { Badge, Button, Chip, Field, H2, Item, KV, List, Note, Row, T, useToast } from "@/components/ui";
import { Avatar, ProBadges } from "./bits";
import { useCatalog } from "@/lib/catalog";

// Perfil do profissional (proHTML) e formulário de marcação (bookForm) do protótipo, numa folha:
// a mesma lógica de apps/web/src/components/services/ProModal.tsx. O preço é calculado pela BD (create_booking).
type Booking = { kind: "service"; serviceKey: string } | { kind: "visit" };

export function ProSheet({ pro, feePct, prefill, onClose }: {
  pro: ProfessionalCard;
  feePct: number;
  prefill: string;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const me = useMe();
  const router = useRouter();
  const toast = useToast();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [slotId, setSlotId] = useState(pro.slots[0]?.id ?? "");
  const [desc, setDesc] = useState(prefill);
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const services = pro.offers.map((o) => ({ key: o.service_key, price: effectivePrice(o.price_cents, pro.price_factor) }));
  const chosen = booking?.kind === "service"
    ? { label: cat.label("service_catalog", booking.serviceKey), price: services.find((s) => s.key === booking.serviceKey)?.price ?? 0 }
    : { label: t("services.visit"), price: pro.hourly_rate_cents };
  const base = chosen.price + pro.callout_cents;
  const fee = clientFee(base, feePct);

  const confirm = async () => {
    setError("");
    if (desc.trim().length < 8) return setError(t("services.err.describe"));
    if (!slotId) return setError(t("services.err.slotTaken"));
    setBusy(true);
    // Fotos (opcional) para o bucket privado fotos-servicos/<user_id>/…
    const photos: string[] = [];
    for (const f of files.slice(0, 6)) {
      const path = `${me.userId}/${uniqueName(EXT[f.mimeType] ?? "jpg")}`;
      if (await uploadFile("fotos-servicos", path, f)) {
        setBusy(false);
        return setError(t("services.err.photo"));
      }
      photos.push(path);
    }
    const res = await createBooking({
      professionalId: pro.id,
      kind: booking?.kind === "service" ? "service" : "visit",
      serviceKey: booking?.kind === "service" ? booking.serviceKey : undefined,
      slotId,
      description: desc,
      photos,
    });
    setBusy(false);
    if (!res.ok) return setError(t(res.error));
    toast(res.status === "confirmed" ? t("services.toast.bookedConfirmed") : t("services.toast.bookedRequested", { name: pro.name }));
    onClose();
    router.navigate("/servicos/cliente/servicos");
  };

  return (
    <Sheet open onClose={onClose} title={booking ? t("services.bookTitle", { name: pro.name }) : pro.name}>
      {!booking ? (
        <>
          <Row style={{ flexWrap: "nowrap" }} gap={12}>
            <Avatar name={pro.name} />
            <T tone="mut" style={{ flex: 1 }}>{cat.label("service_categories", pro.category_key)} · {pro.municipality}, {pro.district}</T>
          </Row>
          <ProBadges active={pro.status === "active"} urgent={pro.accepts_emergencies} />
          <KV items={[
            { label: t("services.rating"), value: `${pro.rating ? formatRating(pro.rating, locale) : "–"} (${pro.jobs_count})` },
            { label: t("services.respondsIn"), value: responseLabel(t, pro.response_minutes) },
            { label: t("services.hourCallout"), value: `${eur(pro.hourly_rate_cents, locale)} / ${eur(pro.callout_cents, locale)}` },
          ]} />
          <H2>{t("services.fixedPrices")}</H2>
          <List>
            {services.map((s) => (
              <Item key={s.key}>
                <Row style={{ justifyContent: "space-between" }}>
                  <T weight="semibold" style={{ flex: 1 }}>{cat.label("service_catalog", s.key)}</T>
                  <T weight="bold">{eur(s.price, locale)}</T>
                </Row>
                <Button small label={t("services.book")} onPress={() => setBooking({ kind: "service", serviceKey: s.key })} style={{ alignSelf: "flex-start" }} />
              </Item>
            ))}
            <Item last>
              <T weight="semibold">{t("services.otherJob")}</T>
              <Note>{t("services.otherJobMeta", { price: eur(pro.hourly_rate_cents, locale) })}</Note>
              <Button small variant="ghost" label={t("services.bookVisit")} onPress={() => setBooking({ kind: "visit" })} style={{ alignSelf: "flex-start" }} />
            </Item>
          </List>
          <H2>{t("services.nextSlots")}</H2>
          <Row gap={6}>
            {pro.slots.length ? pro.slots.map((s) => <Badge key={s.id} label={slotLabel(t, locale, s.starts_at)} />) : <Note>{t("services.noSlots")}</Note>}
          </Row>
          <H2>{t("services.reviews")}</H2>
          {pro.reviews.length ? pro.reviews.map((r) => {
            const n = Math.round(Number(r.stars));
            return (
              <View key={r.id} accessible accessibilityLabel={`${t("services.starsAria", { n })}. ${r.author_label ?? t("services.verifiedClient")}: ${r.body}`}>
                <T><T weight="bold" tone="warn">{"★".repeat(n)}</T> <T weight="bold">{r.author_label ?? t("services.verifiedClient")}</T>: {r.body}</T>
                {r.reply ? <Note>{t("services.reply")}: {r.reply}</Note> : null}
              </View>
            );
          }) : <Note>{t("services.noReviews")}</Note>}
        </>
      ) : (
        <>
          <T tone="mut">{chosen.label}</T>
          <T weight="semibold" size={14}>{t("services.when")}</T>
          <Row gap={6}>
            {pro.slots.map((s) => <Chip key={s.id} label={slotLabel(t, locale, s.starts_at)} selected={slotId === s.id} onPress={() => setSlotId(s.id)} />)}
            {!pro.slots.length && <Note>{t("services.noSlots")}</Note>}
          </Row>
          <Field label={t("services.describe")} value={desc} onChangeText={setDesc} placeholder={t("services.describePh")} multiline />
          <View style={{ gap: 6 }}>
            <T weight="semibold" size={14}>{t("services.photos")}</T>
            <Row>
              <Button small variant="ghost" icon="folder" label={t("mobile.upload.pick")} onPress={() => pickImages(6).then(setFiles)} />
              {files.length > 0 && <Badge kind="ver" label={`${files.length} ✓`} />}
            </Row>
          </View>
          <List>
            {[
              [chosen.label, eur(chosen.price, locale)],
              [t("services.callout"), eur(pro.callout_cents, locale)],
              [t("services.serviceFee", { pct: feePct }), eur(fee, locale)],
              [t("services.total"), eur(base + fee, locale)],
            ].map(([k, v], i) => (
              <Item key={k} last={i === 3}>
                <Row style={{ justifyContent: "space-between" }}>
                  <T weight={i === 3 ? "bold" : "regular"}>{k}</T>
                  <T weight="bold">{v}</T>
                </Row>
              </Item>
            ))}
          </List>
          <Note>{t("services.protectedNote")}</Note>
          <Note tone="warn">{t("mobile.pay.simulated")}</Note>
          {error ? <T tone="bad">{error}</T> : null}
          <Row>
            <Button label={t("services.confirmBooking")} busy={busy} onPress={confirm} />
            <Button variant="ghost" label={t("common.cancel")} onPress={() => setBooking(null)} />
          </Row>
        </>
      )}
    </Sheet>
  );
}
