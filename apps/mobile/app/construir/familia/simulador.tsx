import { useState } from "react";
import { View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { eligibleSupports, finishFactors, simulateHouse } from "@easyhouse/shared";
import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { useColors } from "@/lib/theme";
import { getBuildCatalog, listBuilders } from "@/lib/data/build";
import { eur, solutionLabel } from "@/lib/data/build-labels";
import { Select } from "@/components/Select";
import { Badge, Button, Field, H1, H2, Item, KV, List, Loading, Note, Panel, Row, Screen, T } from "@/components/ui";
import { useCatalog } from "@/lib/catalog";

// /construir/familia/simulador — V.casa_familia_simulador (SimulatorView da web): estimativa por solução,
// prazo, classe energética, energia/ano; apoios a que podem ser elegíveis; todas as soluções; Ver construtores.
// Valores de exemplo em build_solutions e settings.build_simulator (editáveis pela Direção).
export default function Simulator() {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const c = useColors();
  const router = useRouter();
  const { data, loading, error, reload } = useLoad(async () => {
    const [catalog, builders] = await Promise.all([getBuildCatalog(), listBuilders()]);
    const ecoByDistrict = Object.fromEntries(cat.districts().map((d) => [d, builders.filter((b) => b.is_eco && b.district === d).length]));
    return { ...catalog, ecoByDistrict };
  });
  const [area, setArea] = useState("120");
  const [district, setDistrict] = useState("");
  const [solution, setSolution] = useState("");
  const [finish, setFinish] = useState("medium");
  const [upTo35, setUpTo35] = useState("yes");
  const [firstHome, setFirstHome] = useState("yes");
  const [withCredit, setWithCredit] = useState("yes");

  // Fatores regionais vêm de settings (distrito sem fator = 1); fatores de acabamento, da lista "Acabamentos".
  const districts = cat.districts();
  const finishes = cat.keys("finishes");
  const dist = district || (districts.includes("Leiria") ? "Leiria" : districts[0] ?? "");
  const sol = solution || (data?.solutions.some((s) => s.key === "lsf") ? "lsf" : data?.solutions[0]?.key ?? "");
  // Área fora de 40–400 m² fica no limite mais próximo (o campo mostra o que a pessoa escreveu).
  const areaM2 = Math.min(400, Math.max(40, Number(area) || 40));
  // Cálculo simples (sem useMemo: o React Compiler já memoriza).
  const simulator = data ? { ...data.simulator, finishes: { ...data.simulator.finishes, ...finishFactors(cat) } } : null;
  const all = data && simulator
    ? data.solutions.map((s) => [s.key, simulateHouse({ areaM2, district: dist, finish }, s, simulator)] as const)
    : [];

  if (loading || error || !data) return <Loading error={error} onRetry={reload} />;
  const r = all.find(([k]) => k === sol)?.[1];
  const max = Math.max(1, ...all.map(([, v]) => v.midCents));
  const supports = eligibleSupports({ upTo35: upTo35 === "yes", firstHome: firstHome === "yes", withCredit: withCredit === "yes" });
  const nEco = data.ecoByDistrict[dist] ?? 0;
  const yesNo = [{ value: "yes", label: t("build.yes") }, { value: "no", label: t("build.no") }];

  return (
    <Screen>
      <H1>{t("build.sim.title")}</H1>
      <T tone="mut">{t("build.sim.sub")}</T>

      <Panel>
        <Note>{solutionLabel(cat, sol)}, {areaM2} m², {dist}</Note>
        {r && (
          <>
            <T weight="bold" size={30} style={{ letterSpacing: -1, lineHeight: 36 }}>{t("build.sim.range", { lo: eur(r.lowCents, locale), hi: eur(r.highCents, locale) })}</T>
            <KV items={[
              { label: t("build.sim.duration"), value: t("build.sim.months", { n: r.months }) },
              { label: t("build.sim.class"), value: r.energyClass },
              { label: t("build.sim.energy"), value: eur(r.energyYearCents, locale) },
            ]} />
          </>
        )}
      </Panel>

      <Panel>
        <Field label={t("build.sim.area")} value={area} onChangeText={setArea} keyboardType="number-pad" />
        <Select label={t("build.district")} value={dist} onChange={setDistrict} options={districts.map((d) => ({ value: d, label: d }))} />
        <Select label={t("build.solution")} value={sol} onChange={setSolution} options={data.solutions.map((s) => ({ value: s.key, label: solutionLabel(cat, s.key) }))} />
        <Select label={t("build.sim.finish")} value={finish} onChange={setFinish}
          options={finishes.map((f) => ({ value: f, label: cat.label("finishes", f) }))} />
      </Panel>

      <H2>{t("build.sim.allSolutions")}</H2>
      <View style={{ gap: 8 }}>
        {all.map(([k, v]) => {
          const on = k === sol;
          return (
            <View key={k} style={{ gap: 3 }}>
              <Row style={{ justifyContent: "space-between" }}>
                <T size={14} weight={on ? "bold" : "regular"}>{solutionLabel(cat, k)}</T>
                <T size={14} weight={on ? "bold" : "regular"}>{eur(Math.round(v.midCents / 100_000) * 100_000, locale)}</T>
              </Row>
              <View style={{ height: 14, borderRadius: 3, backgroundColor: c.pan }}>
                <View style={{ height: 14, borderRadius: 3, width: `${(v.midCents / max) * 100}%`, backgroundColor: on ? c.acc : c.acct }} />
              </View>
            </View>
          );
        })}
      </View>
      <Row>
        <Badge kind="eco" label={t(nEco === 1 ? "build.sim.ecoCount.one" : "build.sim.ecoCount.other", { n: nEco })} />
        <Button label={t("build.sim.seeBuilders")}
          onPress={() => router.navigate(`/construir/familia/construtores?dist=${encodeURIComponent(dist)}&eco=1` as Href)} />
      </Row>

      <H2>{t("build.sim.supportsTitle")}</H2>
      <Panel>
        <Select label={t("build.sim.age")} value={upTo35} onChange={setUpTo35}
          options={[{ value: "yes", label: t("build.sim.ageUpTo35") }, { value: "no", label: t("build.sim.ageOver35") }]} />
        <Select label={t("build.sim.firstHome")} value={firstHome} onChange={setFirstHome} options={yesNo} />
        <Select label={t("build.sim.credit")} value={withCredit} onChange={setWithCredit} options={yesNo} />
      </Panel>
      <List>
        {supports.map((k, i) => (
          <Item key={k} last={i === supports.length - 1}>
            <T weight="bold">{t(`build.support.${k}`)}</T>
            <Note>{t(`build.support.${k}.body`, { district: dist })} {t("build.support.confirm")}</Note>
          </Item>
        ))}
      </List>
      <Note>{t("build.sim.note")}</Note>
    </Screen>
  );
}
