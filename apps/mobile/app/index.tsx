import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import type { MessageKey } from "@easyhouse/i18n";
import { SUPABASE_CONFIGURED, SUPABASE_HOST, SUPABASE_IS_PRIVATE } from "@/lib/supabase";
import { signIn, type SignInResult } from "@/lib/signIn";
import { useSessionAccess } from "@/lib/access";
import { landingPath } from "@/lib/landing";
import { authLog } from "@/lib/authLog";
import { useI18n } from "@/lib/i18n";

const MESSAGES: Record<Exclude<SignInResult, "ok">, MessageKey> = {
  invalid: "auth.error",
  timeout: "auth.timeout",
  network: "auth.network",
  config: "auth.config",
};

export default function Login() {
  const { t } = useI18n();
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

  if (loading || (session && !access)) return <ActivityIndicator style={{ flex: 1 }} />;

  const submit = async () => {
    setBusy(true);
    setError(null);
    const result = await signIn(email.trim(), password);
    if (result !== "ok") setError(result);
    setBusy(false);
  };

  return (
    <View style={s.wrap}>
      <Text style={s.logo}>{t("app.name")}</Text>
      <Text style={s.title}>{t("auth.title")}</Text>
      <TextInput style={s.input} placeholder={t("auth.email")} autoCapitalize="none" keyboardType="email-address"
        autoComplete="email" value={email} onChangeText={setEmail} />
      <TextInput style={s.input} placeholder={t("auth.password")} secureTextEntry autoComplete="password"
        value={password} onChangeText={setPassword} />
      {error && <Text style={s.error} accessibilityRole="alert">{t(MESSAGES[error], { host: SUPABASE_HOST })}</Text>}
      {!error && (!SUPABASE_CONFIGURED || SUPABASE_IS_PRIVATE) && (
        <Text style={s.warn}>{t(SUPABASE_CONFIGURED ? "auth.privateNetwork" : "auth.config", { host: SUPABASE_HOST })}</Text>
      )}
      <Pressable style={s.button} onPress={submit} disabled={busy} accessibilityRole="button">
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>{t("auth.submit")}</Text>}
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, justifyContent: "center", padding: 24, gap: 12 },
  logo: { fontSize: 32, fontWeight: "800", color: "#12142b" },
  title: { fontSize: 18, fontWeight: "600", marginBottom: 12 },
  input: { backgroundColor: "#fff", borderRadius: 14, padding: 14, borderWidth: 1, borderColor: "#e3e0d8" },
  error: { color: "#f2552c" },
  warn: { color: "#a35f00" },
  button: { backgroundColor: "#12142b", borderRadius: 999, padding: 16, alignItems: "center", marginTop: 8 },
  buttonText: { color: "#fff", fontWeight: "700" },
});
