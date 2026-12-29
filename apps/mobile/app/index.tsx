import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import type { MessageKey } from "@easyhouse/i18n";
import { SUPABASE_CONFIGURED, SUPABASE_HOST, SUPABASE_IS_PRIVATE } from "@/lib/supabase";
import { signIn, type SignInResult } from "@/lib/signIn";
import { useSessionAccess } from "@/lib/access";
import { landingPath } from "@/lib/landing";
import { authLog } from "@/lib/authLog";
import { useI18n } from "@/lib/i18n";
import { FONT, useColors } from "@/lib/theme";
import { HouseSvg, HOUSE_STAGES } from "@/components/drawings/HouseSvg";

const MESSAGES: Record<Exclude<SignInResult, "ok">, MessageKey> = {
  invalid: "auth.error",
  timeout: "auth.timeout",
  network: "auth.network",
  config: "auth.config",
};

export default function Login() {
  const { t } = useI18n();
  const c = useColors();
  const router = useRouter();
  const { session, access, loading } = useSessionAccess();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<Exclude<SignInResult, "ok"> | null>(null);
  const [busy, setBusy] = useState(false);

  // Com sessão e papéis lidos, vai para o ecrã inicial do papel (também ao abrir a app já com sessão).
  useEffect(() => {
    if (!session || !access) return;
    const href = landingPath(access);
    authLog("navigate", { to: String(href) });
    router.replace(href);
  }, [session, access, router]);

  if (loading || (session && !access)) return <ActivityIndicator style={{ flex: 1 }} color={c.acc} />;

  const submit = async () => {
    setBusy(true);
    setError(null);
    const result = await signIn(email.trim(), password);
    if (result !== "ok") setError(result);
    setBusy(false);
  };

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
      <Text style={[s.logo, { color: c.ink }]}>{t("app.name")}</Text>
      <Text style={[s.lead, { color: c.mut }]}>{t("login.lead")}</Text>
      <HouseSvg done={HOUSE_STAGES} label={t("house.aria", { done: HOUSE_STAGES })} maxWidth={300} />
      <Text style={[s.title, { color: c.ink }]}>{t("auth.title")}</Text>
      <TextInput style={[s.input, { backgroundColor: c.bg, borderColor: c.line2, color: c.ink }]} placeholderTextColor={c.mut} placeholder={t("auth.email")} autoCapitalize="none" keyboardType="email-address"
        autoComplete="email" value={email} onChangeText={setEmail} />
      <TextInput style={[s.input, { backgroundColor: c.bg, borderColor: c.line2, color: c.ink }]} placeholderTextColor={c.mut} placeholder={t("auth.password")} secureTextEntry autoComplete="password"
        value={password} onChangeText={setPassword} />
      {error && <Text style={[s.error, { color: c.bad }]} accessibilityRole="alert">{t(MESSAGES[error], { host: SUPABASE_HOST })}</Text>}
      {!error && (!SUPABASE_CONFIGURED || SUPABASE_IS_PRIVATE) && (
        <Text style={[s.warn, { color: c.warn }]}>{t(SUPABASE_CONFIGURED ? "auth.privateNetwork" : "auth.config", { host: SUPABASE_HOST })}</Text>
      )}
      <Pressable style={[s.button, { backgroundColor: c.acc }]} onPress={submit} disabled={busy} accessibilityRole="button">
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>{t("auth.submit")}</Text>}
      </Pressable>
      <Pressable testID="crew-entry" style={[s.crew, { borderColor: c.ink }]} onPress={() => router.push("/equipa" as Href)} accessibilityRole="button">
        <Text style={[s.crewText, { color: c.ink }]}>{t("crew.login.entry")}</Text>
      </Pressable>
      <Pressable testID="work-entry" style={[s.crew, { borderColor: c.ink }]} onPress={() => router.push("/trabalho" as Href)} accessibilityRole="button">
        <Text style={[s.crewText, { color: c.ink }]}>{t("login.work")}</Text>
      </Pressable>
      <View style={[s.new, { borderColor: c.line, backgroundColor: c.pan }]}>
        <Text style={[s.newTitle, { color: c.ink }]}>{t("login.new")}</Text>
        <Text style={{ color: c.mut, fontFamily: FONT.regular }}>{t("login.newBody")}</Text>
        <Pressable style={[s.ghost, { borderColor: c.line2 }]} onPress={() => router.replace("/registo")} accessibilityRole="button">
          <Text style={{ color: c.ink, fontFamily: FONT.semibold }}>{t("login.create")}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  wrap: { flexGrow: 1, justifyContent: "center", padding: 24, paddingTop: 64, gap: 12 },
  logo: { fontSize: 30, fontFamily: FONT.black, letterSpacing: -0.6 },
  lead: { fontSize: 17, fontFamily: FONT.regular, lineHeight: 24 },
  title: { fontSize: 20, fontFamily: FONT.bold, marginTop: 8 },
  input: { borderRadius: 8, padding: 12, borderWidth: 1, fontFamily: FONT.regular, fontSize: 15.5 },
  error: { fontFamily: FONT.semibold },
  warn: { fontFamily: FONT.regular },
  button: { borderRadius: 8, padding: 14, alignItems: "center", marginTop: 4, minHeight: 46 },
  buttonText: { color: "#fff", fontFamily: FONT.semibold, fontSize: 15 },
  new: { borderWidth: 1, borderRadius: 12, padding: 16, gap: 6, marginTop: 12 },
  crew: { borderWidth: 2, borderRadius: 12, paddingVertical: 16, alignItems: "center", minHeight: 64, justifyContent: "center", marginTop: 4 },
  crewText: { fontFamily: FONT.bold, fontSize: 18 },
  newTitle: { fontFamily: FONT.bold, fontSize: 16 },
  ghost: { borderWidth: 1, borderRadius: 8, paddingVertical: 10, alignItems: "center", marginTop: 6 },
});
