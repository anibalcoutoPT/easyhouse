import { useState } from "react";
import { View } from "react-native";
import { defaultScores, quickAnalysis } from "@easyhouse/shared";
import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { useColors } from "@/lib/theme";
import { districtPriceRange, getBuildCatalog, getMyFamily, listQuoteRequests } from "@/lib/data/build";
import { budgetLabel, eur, fdate, num, solutionLabel, typologyLabel } from "@/lib/data/build-labels";
import { acceptQuote, sendToMediator, submitBuilderReview } from "@/lib/actions/build";
import { Sheet } from "@/components/Sheet";
import { Select } from "@/components/Select";
import { Badge, Button, Empty, Field, H1, H2, Loading, Note, Panel, Row, Screen, T, useToast } from "@/components/ui";
import { useCatalog } from "@/lib/catalog";

// /construir/familia/orcamentos — V.casa_familia_pedidos + quoteView: orçamentos normalizados (os mesmos 20
// capítulos), o que não inclui, Rever com a mediadora, Aceitar, Análise rápida e Avaliar o construtor.
const STATUS_KIND = { sent: undefined, quoted: "cg", accepted: "eco", declined: "bad" } as const;
const CRITERIA_LIST = "builder_review_criteria"; // lista "Critérios de avaliação do construtor"

export default function Quotes() {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const { data, loading, error, reload, refresh, refreshing } = useLoad(async () => {
    const [family, catalog] = await Promise.all([getMyFamily(), getBuildCatalog()]);
    if (!family) return null;
    const requests = await listQuoteRequests();
    const ranges = Object.fromEntries(await Promise.all(
      [...new Set(requests.filter((r) => r.quote).map((r) => r.district))].map(async (d) => [d, await districtPriceRange(d)] as const),
    ));
    return { family, catalog, requests, ranges };
  });
  if (loading || error) return <Loading error={error} onRetry={reload} />;
  if (!data) return <Screen><Empty icon="home" title={t("build.noFamily")} body={t("build.noFamilyBody")} /></Screen>;

  const { family, catalog, requests, ranges } = data;
  const mediatorFirst = family.mediator?.name.split(" ")[0] ?? "";
  const order = new Map(catalog.chapters.map((c) => [c.key, c.sort]));
  const chapterName = (k: string) => cat.label("quote_chapters", k);

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <H1>{t("tab.build.family.orcamentos")}</H1>
      <T tone="mut">{t("build.quotes.sub", { name: mediatorFirst })}</T>
      {!requests.length && <Note>{t("build.quotes.empty")}</Note>}
      {requests.map((r) => {
        const q = r.quote;
        let analysis: string[] | null = null;
        if (q) {
          // "Análise rápida do assistente": regra determinística (quickAnalysis) com o €/m² do distrito.
          const a = quickAnalysis(q.lines, r.area_m2, ranges[r.district] ?? null, catalog.simulator);
          analysis = [t("build.analysis.intro", { ref: r.ref, total: eur(a.totalCents, locale) })];
          if (a.excluded.length) analysis.push(t("build.analysis.excluded", { list: a.excluded.map(chapterName).join(", "), extra: eur(a.extraCents, locale) }));
          if (a.renewablesNotIncluded) analysis.push(t("build.analysis.renewables"));
          if (a.verdict !== "unknown") analysis.push(t(`build.analysis.price.${a.verdict}`, { price: num(a.pricePerM2Cents, locale), district: r.district }));
          analysis.push(t("build.analysis.suggestion", { name: mediatorFirst }));
        }
        const lines = q ? [...q.lines].sort((a, b) => (order.get(a.chapter_key) ?? 0) - (order.get(b.chapter_key) ?? 0)) : [];
        const excluded = lines.filter((l) => l.state === "excluded");
        return (
          <Panel key={r.id}>
            <Row style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
              <H2 style={{ flex: 1 }}>{r.ref} · {typologyLabel(cat, r.typology)} {solutionLabel(cat, r.solution)}, {r.area_m2} m²</H2>
              <Badge kind={STATUS_KIND[r.status]} label={t(`build.requestStatus.${r.status}`)} />
            </Row>
            <Note>{r.builder?.trading_name} · {t("build.quotes.sentOn", { date: fdate(r.created_at) })} · {budgetLabel(t, locale, r.budget_min_cents, r.budget_max_cents)}</Note>
            {q && (
              <>
                <T weight="bold" size={30} style={{ letterSpacing: -1 }}>{eur(q.total_turnkey_cents, locale)}</T>
                <Note>{t("build.quotes.meta", { weeks: q.weeks, date: fdate(q.valid_until) })}</Note>
                {excluded.length > 0 && <Badge kind="warn" label={t("build.quotes.excluded", { list: excluded.map((l) => chapterName(l.chapter_key)).join(", ") })} />}
                <Chapters lines={lines} chapterName={chapterName} />
              </>
            )}
            <QuoteActions requestId={r.id} quoteRef={r.ref} status={r.status} reviewed={r.reviewed} analysis={analysis} mediatorFirst={mediatorFirst} onDone={reload} />
          </Panel>
        );
      })}
    </Screen>
  );
}

function Chapters({ lines, chapterName }: { lines: { chapter_key: string; state: string; amount_cents: number }[]; chapterName: (k: string) => string }) {
  const { t, locale } = useI18n();
  const c = useColors();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Button variant="ghost" small label={t("build.quotes.seeChapters")} onPress={() => setOpen((v) => !v)} style={{ alignSelf: "flex-start" }} />
      {open && lines.map((l) => (
        <Row key={l.chapter_key} style={{ flexWrap: "nowrap", paddingVertical: 6, borderBottomWidth: 1, borderColor: c.line }}>
          <T size={14} style={{ flex: 1 }}>{chapterName(l.chapter_key)}</T>
          <T size={14} tone={l.state === "excluded" ? "bad" : "mut"}>{t(`build.lineState.${l.state}`)}</T>
          <T size={14} weight="semibold" style={{ width: 90, textAlign: "right" }}>{l.state === "excluded" ? "–" : eur(l.amount_cents, locale)}</T>
        </Row>
      ))}
    </View>
  );
}

function QuoteActions({ requestId, quoteRef, status, reviewed, analysis, mediatorFirst, onDone }: {
  requestId: string;
  quoteRef: string;
  status: "sent" | "quoted" | "accepted" | "declined";
  reviewed: boolean;
  analysis: string[] | null;
  mediatorFirst: string;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const cat = useCatalog();
  const c = useColors();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [stars, setStars] = useState<Record<string, string>>({});
  const [body, setBody] = useState("");
  const [err, setErr] = useState("");

  const run = async (fn: () => Promise<{ ok: true } | { ok: false; error: `${string}.${string}` }>, okMsg: string, after?: () => void) => {
    setErr("");
    setBusy(true);
    const res = await fn();
    setBusy(false);
    if (!res.ok) return setErr(t(res.error));
    after?.();
    toast(okMsg);
    onDone();
  };

  return (
    <View style={{ gap: 8 }}>
      {status === "quoted" && (
        <Row>
          <Button busy={busy} label={t("build.quotes.reviewWith", { name: mediatorFirst })}
            onPress={() => run(() => sendToMediator(t("build.msg.reviewQuote", { ref: quoteRef, name: mediatorFirst })), t("build.toast.sentToMediator", { name: mediatorFirst }))} />
          <Button variant="ghost" disabled={busy} label={t("build.quotes.accept")}
            onPress={() => run(() => acceptQuote(requestId), t("build.toast.accepted"))} />
          {analysis && <Button variant="ghost" label={t("build.quotes.analyse")} onPress={() => setShowAnalysis((v) => !v)} />}
        </Row>
      )}
      {showAnalysis && analysis && (
        <View style={{ backgroundColor: c.acct, borderRadius: 10, padding: 12, gap: 6 }} accessibilityLabel={t("build.quotes.analyse")}>
          {analysis.map((line, i) => <T key={i} size={14.5}>{i > 0 && i < analysis.length - 1 ? "• " : ""}{line}</T>)}
        </View>
      )}
      {status === "accepted" && !reviewed && <Button label={t("build.quotes.reviewBuilder")} onPress={() => setReviewOpen(true)} style={{ alignSelf: "flex-start" }} />}
      {reviewed && <Badge kind="eco" label={t("build.quotes.reviewPublished")} />}
      {!reviewOpen && err ? <T tone="bad">{err}</T> : null}

      <Sheet open={reviewOpen} onClose={() => setReviewOpen(false)} title={t("build.quotes.reviewBuilder")}>
        {cat.keys(CRITERIA_LIST).map((k) => (
          <Select key={k} label={cat.label("builder_review_criteria", k)} value={stars[k] ?? "5"} onChange={(v) => setStars({ ...stars, [k]: v })}
            options={["5", "4", "3", "2", "1"].map((n) => ({ value: n, label: `${"★".repeat(Number(n))}  ${t("build.starsAria", { n })}` }))} />
        ))}
        <Field label={t("build.comment")} value={body} onChangeText={setBody} placeholder={t("build.commentPh")} multiline />
        {err ? <T tone="bad">{err}</T> : null}
        <Button label={t("build.publish")} busy={busy} onPress={() => run(
          () => submitBuilderReview({
            requestId, body,
            scores: { ...defaultScores(cat, CRITERIA_LIST), ...Object.fromEntries(Object.entries(stars).map(([k, v]) => [k, Number(v)])) },
          }),
          t("build.toast.reviewed"),
          () => setReviewOpen(false),
        )} />
      </Sheet>
    </View>
  );
}
