import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Redirect } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useSessionAccess } from "@/lib/access";
import { useI18n } from "@/lib/i18n";

export default function Login() {
  const { t } = useI18n();
  const { session, loading } = useSessionAccess();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  if (loading) return <ActivityIndicator style={{ flex: 1 }} />;
  if (session) return <Redirect href="/home" />;

  const submit = async () => {
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setError(Boolean(error));
    setBusy(false);
  };

  return (
    <View style={s.wrap}>
      <Text style={s.logo}>{t("app.name")}</Text>
      <Text style={s.title}>{t("auth.title")}</Text>
      <TextInput style={s.input} placeholder={t("auth.email")} autoCapitalize="none" keyboardType="email-address"
        value={email} onChangeText={setEmail} />
      <TextInput style={s.input} placeholder={t("auth.password")} secureTextEntry value={password} onChangeText={setPassword} />
      {error && <Text style={s.error}>{t("auth.error")}</Text>}
      <Pressable style={s.button} onPress={submit} disabled={busy}>
        <Text style={s.buttonText}>{busy ? "…" : t("auth.submit")}</Text>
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
  button: { backgroundColor: "#12142b", borderRadius: 999, padding: 16, alignItems: "center", marginTop: 8 },
  buttonText: { color: "#fff", fontWeight: "700" },
});
