import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { MAX_WORK_AREAS, YEAR_BANDS, isoDateIn, type YearBand } from "@easyhouse/shared";
import { isLocale } from "@easyhouse/i18n";
import { AreaProvider, FONT, useColors } from "@/lib/theme";
import { useI18n } from "@/lib/i18n";
import { useCatalog } from "@/lib/catalog";
import { useLoad } from "@/lib/live";
import { useMe } from "@/lib/session";
import { placeLists } from "@/lib/data/work";
import { finishOnboarding } from "@/lib/actions/work";
import { PlainFrame } from "@/components/shell/AreaShell";
import { Select } from "@/components/Select";
import { DateSelect } from "@/components/work/DateSelect";
import { Button, Check, Chip, Field, H1, H2, Loading, Note, Row, Screen, T, Track } from "@/components/ui";

// Percurso "Procuro trabalho" na app (igual à web): língua → ofícios → onde → quando → conta. Nada fica guardado
// antes do último passo. Caixas grandes, para o telemóvel.
type Step = "lang" | "trades" | "where" | "when" | "account";
const STEPS: Step[] = ["lang", "trades", "where", "when", "account"];
type Start = "now" | "twoWeeks" | "date";

export default function WorkStart() {
  return (
    <AreaProvider value="work">
      <PlainFrame>
        <Onboarding />
      </PlainFrame>
    </AreaProvider>
  );
}

function Box({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected }}
      style={{ borderWidth: selected ? 2 : 1, borderColor: selected ? c.acc : c.line2, backgroundColor: selected ? c.acct : c.bg, borderRadius: 12, padding: 16, minWidth: "46%", flexGrow: 1 }}>
      <T style={{ fontFamily: FONT.bold }} size={17}>{label}</T>
    </Pressable>
  );
}

function Onboarding() {
  const { t, locale, setLocale } = useI18n();
  const cat = useCatalog();
  const me = useMe();
  const router = useRouter();
  const { data: places, loading, error, reload } = useLoad(placeLists);
  const [step, setStep] = useState<Step>("lang");
  const [trades, setTrades] = useState<Record<string, YearBand | null>>({});
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestion, setSuggestion] = useState("");
  const [district, setDistrict] = useState("");
  const [whole, setWhole] = useState(false);
  const [areas, setAreas] = useState<string[]>([]);
  const [startKind, setStartKind] = useState<Start | null>(null);
  const [date, setDate] = useState("");
  const [name, setName] = useState(me.name);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [more, setMore] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const concelhos = useMemo(() => (places?.municipalities ?? []).filter((m) => m.district_code === district), [places, district]);
  if (loading || error || !places) return <Loading error={error} onRetry={reload} />;
  const idx = STEPS.indexOf(step);
  const hasSession = Boolean(me.session);

  const tradesOk = Object.keys(trades).length > 0 && Object.values(trades).every((b) => b !== null);
  const whereOk = Boolean(district) && (whole || areas.length > 0);
  const whenOk = startKind === "now" || startKind === "twoWeeks" || (startKind === "date" && /^\d{4}-\d{2}-\d{2}$/.test(date));
  const accountOk = consent && (hasSession || (name.trim().length >= 2 && /\S+@\S+\.\S+/.test(email) && password.length >= 8));
  const availableFrom = startKind === "now" ? isoDateIn(0) : startKind === "twoWeeks" ? isoDateIn(14) : date;

  const submit = async () => {
    setBusy(true);
    setErr("");
    const r = await finishOnboarding({
      display_name: me.name || name.trim(), available_from: availableFrom || null, languages: [locale], driving_licence: "none",
      safety_training: false, about: null, visible: true, whole_district_id: whole ? district : null, areas: whole ? [] : areas,
      trades: Object.entries(trades).map(([key, band]) => ({ key, years: YEAR_BANDS.find((b) => b.id === band)?.years ?? 1 })),
      consent: true, suggestion: suggestion.trim() || undefined,
      account: hasSession ? undefined : { name: name.trim(), email: email.trim(), password },
    }, locale);
    setBusy(false);
    if (!r.ok) return setErr(t(r.error));
    if (r.confirmEmail) return setSent(true);
    me.reload();
    router.replace("/trabalho/procuro/ofertas" as Href);
  };

  if (sent) {
    return (
      <Screen>
        <H1>{t("work.onb.sent.title")}</H1>
        <T>{t("work.onb.sent.body")}</T>
        <Button label={t("work.home.login")} onPress={() => router.replace("/" as Href)} />
      </Screen>
    );
  }

  return (
    <Screen>
      <H1>{t("work.onb.title")}</H1>
      <Track steps={STEPS.map((s) => t(`work.onb.step.${s}`))} current={idx} />

      {step === "lang" && (
        <>
          <H2>{t("work.onb.lang.title")}</H2>
          <Row style={{ flexWrap: "wrap" }} gap={8}>
            {cat.items("ui_languages").filter((l) => isLocale(l.key)).map((l) => (
              <Box key={l.key} label={String(l.extra.native_name ?? l.key)} selected={locale === l.key}
                onPress={() => { if (isLocale(l.key)) setLocale(l.key); setStep("trades"); }} />
            ))}
          </Row>
        </>
      )}

      {step === "trades" && (
        <>
          <H2>{t("work.onb.trades.title")}</H2>
          <Note>{t("work.onb.trades.sub")}</Note>
          {cat.items("trades").map((it) => {
            const on = it.key in trades;
            return (
              <View key={it.key} style={{ gap: 6 }}>
                <Box label={cat.label("trades", it.key)} selected={on}
                  onPress={() => setTrades((cur) => { const n = { ...cur }; if (on) delete n[it.key]; else n[it.key] = null; return n; })} />
                {on && (
                  <Row style={{ flexWrap: "wrap" }} gap={6}>
                    {YEAR_BANDS.map((b) => <Chip key={b.id} label={t(`work.years.${b.id}`)} selected={trades[it.key] === b.id} onPress={() => setTrades((c) => ({ ...c, [it.key]: b.id }))} />)}
                  </Row>
                )}
              </View>
            );
          })}
          {suggestOpen
            ? <Field label={t("work.onb.trades.suggestLabel")} value={suggestion} onChangeText={setSuggestion} maxLength={80} />
            : <Button variant="ghost" small label={t("work.onb.trades.suggest")} onPress={() => setSuggestOpen(true)} style={{ alignSelf: "flex-start" }} />}
        </>
      )}

      {step === "where" && (
        <>
          <H2>{t("work.onb.where.title")}</H2>
          <Select label={t("work.onb.where.district")} value={district} placeholder={t("work.onb.where.choose")}
            onChange={(v) => { setDistrict(v); setAreas([]); setWhole(false); }}
            options={places.districts.map((d) => ({ value: d.code, label: d.name }))} />
          {district ? <Box label={t("work.onb.where.whole")} selected={whole} onPress={() => setWhole(!whole)} /> : null}
          {district && !whole ? (
            <>
              <Note>{t("work.onb.where.max", { n: areas.length, max: MAX_WORK_AREAS })}</Note>
              <Row style={{ flexWrap: "wrap" }} gap={6}>
                {concelhos.map((m) => (
                  <Chip key={m.code} label={m.name} selected={areas.includes(m.code)}
                    onPress={() => setAreas((cur) => (cur.includes(m.code) ? cur.filter((c) => c !== m.code) : cur.length >= MAX_WORK_AREAS ? cur : [...cur, m.code]))} />
                ))}
              </Row>
            </>
          ) : null}
        </>
      )}

      {step === "when" && (
        <>
          <H2>{t("work.onb.when.title")}</H2>
          <Row style={{ flexWrap: "wrap" }} gap={8}>
            {(["now", "twoWeeks", "date"] as Start[]).map((k) => <Box key={k} label={t(`work.onb.when.${k}`)} selected={startKind === k} onPress={() => setStartKind(k)} />)}
          </Row>
          {startKind === "date" && <DateSelect label={t("work.onb.when.dateLabel")} value={date} onChange={setDate} />}
        </>
      )}

      {step === "account" && (
        <>
          <H2>{t("work.onb.account.title")}</H2>
          {hasSession ? <Note>{t("work.onb.account.using", { email: me.email })}</Note> : (
            <>
              <Field label={t("work.onb.account.name")} value={name} onChangeText={setName} autoComplete="name" />
              <Field label={t("work.onb.account.email")} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
              <Field label={t("work.onb.account.password")} value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
              <Note>{t("work.onb.account.passwordHint")}</Note>
            </>
          )}
          <Check label={t("work.onb.consent")} checked={consent} onChange={setConsent} />
          <Button variant="ghost" small label={t("work.onb.consentMore")} onPress={() => setMore(!more)} style={{ alignSelf: "flex-start" }} />
          {more && (
            <>
              <Note>{t("work.onb.consentText1")}</Note>
              <Note>{t("work.onb.consentText2")}</Note>
              <Note>{t("work.onb.consentText3")}</Note>
            </>
          )}
          <Note>{t("work.onb.account.later")}</Note>
        </>
      )}

      {err ? <T tone="bad">{err}</T> : null}
      <Row>
        {idx > 0 && <Button variant="ghost" label={t("work.back")} disabled={busy} onPress={() => setStep(STEPS[idx - 1]!)} />}
        {step !== "account" ? (
          <Button label={t("work.next")} onPress={() => setStep(STEPS[idx + 1]!)}
            disabled={(step === "trades" && !tradesOk) || (step === "where" && !whereOk) || (step === "when" && !whenOk)} />
        ) : (
          <Button label={t("work.onb.account.submit")} busy={busy} disabled={!accountOk} onPress={submit} />
        )}
      </Row>
    </Screen>
  );
}
