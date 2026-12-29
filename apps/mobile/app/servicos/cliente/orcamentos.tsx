import { useState } from "react";
import { View } from "react-native";
import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { getServicesCatalog, listClientQuoteRequests, listProfessionalCards } from "@/lib/data/services";
import { eur } from "@/lib/data/services-labels";
import { chooseProposal, createQuoteRequest } from "@/lib/actions/services";
import { Select } from "@/components/Select";
import { Stars } from "@/components/services/bits";
import { Badge, Button, Field, H1, H2, Item, List, Loading, Note, Panel, Row, Screen, T, useToast } from "@/components/ui";
import { useCatalog } from "@/lib/catalog";

// /servicos/cliente/orcamentos — V.serv_cliente_orcamentos: Novo pedido (enviado a vários profissionais)
// e propostas recebidas lado a lado (na app, em lista, da mais barata para a mais cara).
export default function Quotes() {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const toast = useToast();
  const { data, loading, error, reload, refresh, refreshing } = useLoad(async () => {
    const [catalog, requests] = await Promise.all([getServicesCatalog(), listClientQuoteRequests()]);
    const proIds = [...new Set(requests.flatMap((r) => r.proposals.map((p) => p.professional_id)))];
    const pros = new Map((proIds.length ? await listProfessionalCards({ ids: proIds }) : []).map((p) => [p.id, p]));
    return { categories: catalog.categories, requests, pros };
  });
  const [choosing, setChoosing] = useState<string | null>(null);

  if (loading || error || !data) return <Loading error={error} onRetry={reload} />;
  const date = (iso: string) => new Date(iso).toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit", timeZone: "Europe/Lisbon" });

  const choose = async (id: string) => {
    setChoosing(id);
    const res = await chooseProposal(id);
    setChoosing(null);
    toast(res.ok ? t("services.toast.proposalChosen") : t(res.error));
    if (res.ok) reload();
  };

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <H1>{t("tab.services.client.orcamentos")}</H1>
      <T tone="mut">{t("services.quotesIntro")}</T>
      <NewQuoteForm categories={data.categories} onSent={reload} />
      {data.requests.map((r) => (
        <Panel key={r.id}>
          <Row style={{ justifyContent: "space-between", alignItems: "flex-start", flexWrap: "nowrap" }}>
            <View style={{ flex: 1 }}>
              <H2 style={{ marginBottom: 0 }}>{r.title}</H2>
              <Note>{t("services.quoteMeta", {
                cat: cat.label("service_categories", r.category_key),
                date: date(r.created_at),
                sent: t(r.targets.length === 1 ? "services.count.one" : "services.count.other", { n: r.targets.length }),
              })}</Note>
            </View>
            <Badge kind={r.status === "awarded" ? "eco" : "cg"} label={r.status === "awarded"
              ? t("services.awarded")
              : t(r.proposals.length === 1 ? "services.proposals.one" : "services.proposals.other", { n: r.proposals.length })} />
          </Row>
          {r.proposals.length ? (
            <List>
              {[...r.proposals].sort((a, b) => a.amount_cents - b.amount_cents).map((x, i, arr) => {
                const p = data.pros.get(x.professional_id);
                return (
                  <Item key={x.id} last={i === arr.length - 1}>
                    <Row style={{ justifyContent: "space-between" }}>
                      <Row gap={6}><T weight="bold">{p?.name ?? "—"}</T>{p && <Stars rating={p.rating} />}</Row>
                      <T weight="bold" size={17}>{eur(x.amount_cents, locale)}</T>
                    </Row>
                    <Note>{t("services.duration")}: {x.duration}</Note>
                    <Note>{t("services.includes")}: {x.includes}</Note>
                    {r.status === "open"
                      ? <Button small label={t("services.choose")} busy={choosing === x.id} disabled={choosing !== null} onPress={() => choose(x.id)} style={{ alignSelf: "flex-start" }} />
                      : x.chosen ? <Badge kind="eco" label={t("services.chosen")} /> : null}
                  </Item>
                );
              })}
            </List>
          ) : (
            <Note>{t("services.waitingProposals")}</Note>
          )}
        </Panel>
      ))}
    </Screen>
  );
}

function NewQuoteForm({ categories, onSent }: { categories: string[]; onSent: () => void }) {
  const { t } = useI18n();
  const cat = useCatalog();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(categories.includes("painter") ? "painter" : categories[0] ?? "");
  const [desc, setDesc] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setErr("");
    if (!title.trim()) return setErr(t("services.err.quoteTitle"));
    setBusy(true);
    const res = await createQuoteRequest(title, category, desc);
    setBusy(false);
    if (!res.ok) return setErr(t(res.error));
    setTitle("");
    setDesc("");
    toast(res.sent ? t(res.sent === 1 ? "services.toast.quoteSent.one" : "services.toast.quoteSent.other", { n: res.sent }) : t("services.toast.quoteNoPros"));
    onSent();
  };

  return (
    <Panel title={t("services.newRequest")}>
      <Field label={t("services.whatYouNeed")} value={title} onChangeText={setTitle} placeholder={t("services.whatYouNeedPh")} />
      <Select label={t("services.category")} value={category} onChange={setCategory} options={categories.map((c) => ({ value: c, label: cat.label("service_categories", c) }))} />
      <Field label={t("services.details")} value={desc} onChangeText={setDesc} placeholder={t("services.detailsPh")} multiline />
      {err ? <T tone="bad">{err}</T> : null}
      <Button label={t("tab.services.client.orcamentos")} busy={busy} onPress={submit} style={{ alignSelf: "flex-start" }} />
    </Panel>
  );
}
