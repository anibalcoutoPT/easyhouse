import { useMemo, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { budgetRanges, type Typology } from "@easyhouse/shared";
import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { getBuildCatalog, getMyFamily, listBuilderProfiles, type BuilderProfile } from "@/lib/data/build";
import { budgetLabel, fdate, num, solutionLabel, solutionsLabel, typologyLabel } from "@/lib/data/build-labels";
import { recordBuilderView, requestQuote, sendToMediator } from "@/lib/actions/build";
import { Sheet } from "@/components/Sheet";
import { Select } from "@/components/Select";
import { BuilderBadges, BuilderCard, BuilderStars } from "@/components/build/bits";
import { Button, Check, Chip, Field, H1, H2, KV, Loading, Note, Panel, Row, Screen, T, useToast } from "@/components/ui";
import { useCatalog } from "@/lib/catalog";

// /construir/familia/construtores — V.casa_familia_explorar: filtros (distrito, solução, ordenação, só ECO),
// comparar até 4, pedir opinião à mediadora, perfil (portefólio, avaliações) e pedir orçamento (pedidoForm).
// O mapa por distrito da web aparece aqui como fichas de distrito com o número de construtores.
type Sort = "reliability" | "rating" | "price" | "availability";
const SORTS: Record<Sort, (a: BuilderProfile, b: BuilderProfile) => number> = {
  reliability: (a, b) => b.reliability_score - a.reliability_score,
  rating: (a, b) => b.rating - a.rating,
  price: (a, b) => a.price_min_m2_cents - b.price_min_m2_cents,
  availability: (a, b) => (a.next_start_date ?? "9999").localeCompare(b.next_start_date ?? "9999"),
};

export default function Builders() {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const toast = useToast();
  const router = useRouter();
  const sp = useLocalSearchParams<{ dist?: string; eco?: string; sol?: string }>();
  const { data, loading, error, reload, refresh, refreshing } = useLoad(async () => {
    const [catalog, builders, family] = await Promise.all([getBuildCatalog(), listBuilderProfiles(), getMyFamily()]);
    return { catalog, builders, family };
  });
  const [dist, setDist] = useState(typeof sp.dist === "string" ? sp.dist : "all");
  const [sol, setSol] = useState(typeof sp.sol === "string" ? sp.sol : "all");
  const [eco, setEco] = useState(sp.eco === "1");
  const [sort, setSort] = useState<Sort>("reliability");
  const [cmp, setCmp] = useState<string[]>([]);
  const [open, setOpen] = useState<{ id: string; view: "profile" | "request" } | null>(null);
  const [busy, setBusy] = useState(false);

  const builders = useMemo(() => data?.builders ?? [], [data]);
  const districts = cat.districts();
  const base = useMemo(() => builders.filter((b) => (sol === "all" || b.solutions.includes(sol)) && (!eco || b.is_eco)), [builders, sol, eco]);
  const list = useMemo(() => base.filter((b) => dist === "all" || b.district === dist).sort(SORTS[sort]), [base, dist, sort]);

  if (loading || error || !data) return <Loading error={error} onRetry={reload} />;
  const canRequest = !!data.family;
  const mediatorFirst = data.family?.mediator?.name.split(" ")[0] ?? "";
  const counts = Object.fromEntries(districts.map((d) => [d, base.filter((b) => b.district === d).length]));
  const compared = cmp.map((id) => builders.find((b) => b.id === id)).filter((b): b is BuilderProfile => !!b);
  const current = open ? builders.find((b) => b.id === open.id) : undefined;

  const openProfile = (id: string) => {
    setOpen({ id, view: "profile" });
    void recordBuilderView(id);
  };

  const askOpinion = async () => {
    setBusy(true);
    const names = compared.map((b) => b.trading_name).join(", ");
    const res = await sendToMediator(t("build.msg.compare", { names, name: mediatorFirst }));
    setBusy(false);
    toast(res.ok ? t("build.toast.opinionAsked", { name: mediatorFirst }) : t(res.error));
  };

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <H1>{t("build.explore.title")}</H1>
      <T tone="mut">{t("build.explore.sub", { name: mediatorFirst })}</T>

      <Row gap={6}>
        <Chip label={`${t("build.allDistricts")} (${base.length})`} selected={dist === "all"} onPress={() => setDist("all")} />
        {districts.filter((d) => counts[d] || d === dist).map((d) => (
          <Chip key={d} label={`${d} (${counts[d] ?? 0})`} selected={dist === d} onPress={() => setDist(d)} />
        ))}
      </Row>
      <Select label={t("build.solution")} value={sol} onChange={setSol}
        options={[{ value: "all", label: t("build.allSolutions") }, ...data.catalog.solutions.map((s) => ({ value: s.key, label: solutionLabel(cat, s.key) }))]} />
      <Select label={t("build.sort")} value={sort} onChange={setSort}
        options={(Object.keys(SORTS) as Sort[]).map((k) => ({ value: k, label: t(`build.sort.${k}`) }))} />
      <Check label={t("build.onlyEco")} checked={eco} onChange={setEco} />
      <Note>{t(list.length === 1 ? "build.count.one" : "build.count.other", { n: list.length })}</Note>

      {compared.length > 1 && (
        <Panel title={t("build.compare.title")}>
          {compared.map((b) => (
            <View key={b.id} style={{ gap: 4, marginBottom: 6 }}>
              <T weight="bold">{b.trading_name}</T>
              <KV items={[
                { label: t("build.rating"), value: b.rating ? `★ ${b.rating.toFixed(1)} (${b.reviews_count})` : `– (${b.reviews_count})` },
                { label: t("build.priceM2"), value: t("build.rangeEur", { min: num(b.price_min_m2_cents, locale), max: num(b.price_max_m2_cents, locale) }) },
                { label: t("build.nextStart"), value: fdate(b.next_start_date) },
                { label: t("build.reliabilityLabel"), value: `${b.reliability_score}/100` },
                { label: t("build.ongoingWorks"), value: String(b.ongoing_works) },
                { label: t("build.solutions"), value: solutionsLabel(cat, b.solutions) },
              ]} />
            </View>
          ))}
          <Row>
            {canRequest && <Button variant="ghost" busy={busy} label={t("build.compare.ask", { name: mediatorFirst })} onPress={askOpinion} />}
            <Button variant="ghost" label={t("build.compare.clear")} onPress={() => setCmp([])} />
          </Row>
        </Panel>
      )}

      {list.length ? list.map((b) => (
        <BuilderCard key={b.id} b={b}>
          <Row>
            <Button label={t("build.viewProfile")} onPress={() => openProfile(b.id)} />
          </Row>
          <Check label={t("build.compare.toggle")} checked={cmp.includes(b.id)}
            onChange={(v) => setCmp(v ? [...cmp, b.id].slice(-4) : cmp.filter((x) => x !== b.id))} />
        </BuilderCard>
      )) : <Note>{t("build.noneFound")}</Note>}

      <Panel>
        <T weight="bold">{t("build.areBuilder")}</T>
        <Note>{t("build.areBuilderSub")}</Note>
      </Panel>

      <Sheet open={!!current && open?.view === "profile"} onClose={() => setOpen(null)} title={current?.trading_name ?? ""}>
        {current && (
          <>
            <Note>{t("build.profile.meta", { place: `${current.municipality}, ${current.district}`, team: current.team_size, hour: num(current.hourly_rate_cents, locale) })}</Note>
            <BuilderBadges b={current} />
            <Row><BuilderStars rating={current.rating} /><Note>({current.reviews_count})</Note></Row>
            <KV items={[
              { label: t("build.reliabilityLabel"), value: `${current.reliability_score}/100` },
              { label: t("build.nextStart"), value: fdate(current.next_start_date) },
            ]} />
            <H2>{t("build.portfolio")}</H2>
            {current.portfolio.map((w) => (
              <View key={w.id}>
                <T weight="semibold">{t("build.portfolio.workLabel", { typology: typologyLabel(cat, w.typology), area: w.area_m2, year: w.year })}</T>
                <Note>
                  {solutionLabel(cat, w.solution)} · {t("build.portfolio.finalPrice")} {num(w.final_price_m2_cents, locale)} € · {t("build.portfolio.months")} {w.planned_months} / {w.actual_months} {t("build.months")} · {t("build.portfolio.class")} {w.energy_class}
                </Note>
              </View>
            ))}
            <H2>{t("build.reviews")}</H2>
            {current.reviews.length ? current.reviews.map((r) => {
              const n = Math.round(Number(r.stars));
              return (
                <View key={r.id}>
                  <T><T tone="warn" weight="bold">{"★".repeat(n)}</T> <T weight="bold">{r.author_label ?? t("build.verifiedFamily")}</T>{r.body ? `: ${r.body}` : ""}</T>
                  {r.reply ? <Note>{t("build.reply")}: {r.reply}</Note> : null}
                </View>
              );
            }) : <Note>{t("build.noReviewsYet")}</Note>}
            {canRequest && <Button label={t("build.requestQuote")} onPress={() => setOpen({ id: current.id, view: "request" })} />}
          </>
        )}
      </Sheet>

      {current && open?.view === "request" && (
        <RequestForm builder={current} mediatorFirst={mediatorFirst} onClose={() => setOpen(null)}
          onSent={(ref) => {
            setOpen(null);
            toast(t("build.toast.requestSent", { ref, name: mediatorFirst }));
            router.navigate("/construir/familia/orcamentos");
          }} />
      )}
    </Screen>
  );
}

/** pedidoForm(b): o quê, área, solução, orçamento total. */
function RequestForm({ builder, mediatorFirst, onClose, onSent }: {
  builder: BuilderProfile; mediatorFirst: string; onClose: () => void; onSent: (ref: string) => void;
}) {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const typologies = cat.keys("typologies");
  const ranges = budgetRanges(cat);
  const [typology, setTypology] = useState<Typology>(typologies.includes("t2") ? "t2" : typologies[0] ?? "");
  const [area, setArea] = useState("110");
  const [solution, setSolution] = useState(builder.solutions[0] ?? "");
  const [budget, setBudget] = useState((ranges[1] ?? ranges[0])?.key ?? "");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Sheet open onClose={onClose} title={t("build.requestQuote")}>
      <T tone="mut">{t("build.request.sub", { builder: builder.trading_name, name: mediatorFirst })}</T>
      <Select label={t("build.request.what")} value={typology} onChange={setTypology} options={typologies.map((k) => ({ value: k, label: typologyLabel(cat, k) }))} />
      <Field label={t("build.request.area")} value={area} onChangeText={setArea} keyboardType="number-pad" />
      <Select label={t("build.solution")} value={solution} onChange={setSolution} options={builder.solutions.map((s) => ({ value: s, label: solutionLabel(cat, s) }))} />
      <Select label={t("build.request.budget")} value={budget} onChange={setBudget}
        options={ranges.map((r) => ({ value: r.key, label: budgetLabel(t, locale, r.min, r.max) }))} />
      {err ? <T tone="bad">{err}</T> : null}
      <Button label={t("build.request.send")} busy={busy} onPress={async () => {
        const n = Number(area);
        if (!(n >= 20 && n <= 400)) return setErr(t("build.err.area"));
        setBusy(true);
        const res = await requestQuote({ builderId: builder.id, typology, areaM2: Math.round(n), solution, budget: ranges.find((r) => r.key === budget) });
        setBusy(false);
        if (!res.ok) return setErr(t(res.error));
        onSent(res.ref);
      }} />
    </Sheet>
  );
}
