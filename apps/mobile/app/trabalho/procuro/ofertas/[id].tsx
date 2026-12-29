import { useState } from "react";
import { Linking } from "react-native";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { OFFICIAL_LINKS, contractLabel, payLabel, requirementLabels, responseState, startLabel, tradesTitle } from "@easyhouse/shared";
import { useI18n } from "@/lib/i18n";
import { useCatalog } from "@/lib/catalog";
import { useLoad } from "@/lib/live";
import { offerDetail } from "@/lib/data/work";
import { expressInterest, report } from "@/lib/actions/work";
import { Select } from "@/components/Select";
import { Sheet } from "@/components/Sheet";
import { Badge, Button, Empty, Field, H1, KV, Loading, Note, Panel, Row, Screen, T, useToast } from "@/components/ui";

// /trabalho/procuro/ofertas/<id> — como na web: campos na língua da pessoa, notas no original ("Escrito pela
// empresa"), quem é a empresa (dados legais + pesquisa IMPIC), "Tenho interesse" grande e "Denunciar".
export default function OfferDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const router = useRouter();
  const toast = useToast();
  const { data: o, loading, error, reload, refresh, refreshing } = useLoad(() => offerDetail(id), [id]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");

  if (loading || error) return <Loading error={error} onRetry={reload} />;
  if (!o) return <Screen><Empty icon="search" title={t("work.offer.closed")} /></Screen>;
  const reqs = requirementLabels(cat, t, o.requirements);
  const verifiedOn = o.verified_at ? new Date(o.verified_at).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" }) : "";
  const open = o.status === "published" && o.business_valid;

  const interest = async () => {
    setBusy(true);
    setErr("");
    const r = await expressInterest(o.id);
    setBusy(false);
    if (!r.ok) return setErr(t(r.error));
    toast(t("work.offer.interestSent", { company: o.business_name }));
    reload();
  };
  const sendReport = async () => {
    const r = await report(o.id, reason, details);
    if (!r.ok) return toast(t(r.error));
    setReporting(false);
    toast(t("work.report.sent"));
  };

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <Button variant="ghost" small icon="back" label={t("tab.work.worker.ofertas")} onPress={() => router.navigate("/trabalho/procuro/ofertas" as Href)} style={{ alignSelf: "flex-start" }} />
      <H1>{tradesTitle(cat, t, o)}</H1>
      <T tone="mut">{o.concelho_name} · {o.district_name}</T>
      <Panel>
        <KV items={[
          { label: t("work.offer.f.kind"), value: o.kind === "employment" ? t("work.offers.employment") : t("work.offers.subcontract") },
          { label: t("work.offer.f.pay"), value: payLabel(t, locale, o) },
          { label: t("work.offer.f.contract"), value: contractLabel(t, o) },
          { label: t("work.offer.f.start"), value: startLabel(t, locale, o.start_date) },
          { label: t("work.offer.f.place"), value: `${o.concelho_name}, ${o.district_name}` },
          { label: t("work.offer.f.includes"), value: o.include_keys.length ? o.include_keys.map((k) => cat.label("job_includes", k)).join(", ") : "—" },
          { label: t("work.offer.f.requirements"), value: reqs.length ? reqs.join(", ") : "—" },
        ]} />
      </Panel>
      {o.notes ? (
        <Panel title={t("work.offer.notes")}>
          <T>{o.notes}</T>
          <Note>{t("work.offer.notesByCompany")}</Note>
        </Panel>
      ) : null}
      <Panel title={t("work.offer.company")} tint>
        <KV items={[
          { label: t("work.offer.legalName"), value: o.business_name },
          { label: t("work.offer.nipc"), value: o.business_nif },
          { label: t("work.offer.impic"), value: o.impic_number ? `${o.impic_number} (${t(`work.impic.${o.impic_kind}`)})` : "—" },
        ]} />
        <Row>{o.business_valid ? <Badge kind="ver" label={t("work.offer.verifiedOn", { date: verifiedOn })} /> : <Badge kind="warn" label={t("work.offer.notVerified")} />}</Row>
        <Button variant="ghost" small label={t("work.offer.impicLink")} onPress={() => Linking.openURL(OFFICIAL_LINKS.impicSearch)} style={{ alignSelf: "flex-start" }} />
      </Panel>
      {err ? <T tone="bad">{err}</T> : null}
      {o.my_response_status ? (
        <Panel>
          <T weight="bold">{t(`work.app.state.${responseState(o.my_response_status, Boolean(o.my_hired_confirmed_at))}`)}</T>
          <Button variant="ghost" small label={t("tab.work.worker.candidaturas")} onPress={() => router.navigate("/trabalho/procuro/candidaturas" as Href)} style={{ alignSelf: "flex-start" }} />
        </Panel>
      ) : open ? (
        <Button label={t("work.offer.interest")} busy={busy} onPress={interest} />
      ) : (
        <Note>{t("work.offer.closed")}</Note>
      )}
      <Button variant="ghost" icon="alert" label={t("work.report.button")} onPress={() => setReporting(true)} style={{ alignSelf: "flex-start" }} />

      <Sheet open={reporting} onClose={() => setReporting(false)} title={t("work.report.title")}>
        <Note>{t("work.report.sub")}</Note>
        <Select label={t("work.report.reason")} value={reason} onChange={setReason}
          options={cat.items("report_reasons").map((r) => ({ value: r.key, label: cat.label("report_reasons", r.key) }))} />
        <Field label={t("work.report.details")} value={details} onChangeText={setDetails} maxLength={500} multiline />
        <Button label={t("work.report.send")} disabled={!reason} onPress={sendReport} />
      </Sheet>
    </Screen>
  );
}
