import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { PIN_RE, TEAM_CODE_RE } from "@easyhouse/shared";
import type { MessageKey } from "@easyhouse/i18n";
import { apiFetch, API_ERROR_MESSAGE } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { useI18n } from "@/lib/i18n";
import { FONT, useColors } from "@/lib/theme";
import { Icon } from "@/components/Icon";

// "Sou da equipa de obra": código do construtor (ex.: RIB-4821) + PIN de 6 dígitos dado pelo construtor.
// Sem email nem SMS. O servidor confirma o PIN (com limite de tentativas) e devolve a sessão.

const CODE_KEY = "easyhouse-team-code";

export default function CrewLogin() {
  const { t } = useI18n();
  const c = useColors();
  const router = useRouter();
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(CODE_KEY).then((v) => v && setCode(v), () => {});
  }, []);

  const normCode = code.trim().toUpperCase().replace(/^([A-Z]{3})(\d{4})$/, "$1-$2");
  const valid = TEAM_CODE_RE.test(normCode) && PIN_RE.test(pin);

  const submit = async () => {
    if (!valid) {
      setError("crew.login.invalid");
      return;
    }
    setBusy(true);
    setError(null);
    const res = await apiFetch<{ access_token: string; refresh_token: string }>("/api/obra/equipa/entrar", {
      body: { code: normCode, pin },
    });
    if (!res.ok) {
      setBusy(false);
      setError(res.error === "http" ? (res.status === 429 ? "crew.login.tooMany" : "crew.login.invalid") : API_ERROR_MESSAGE[res.error]);
      return;
    }
    const { error: sessionError } = await supabase.auth.setSession(res.data);
    setBusy(false);
    if (sessionError) {
      setError("crew.login.invalid");
      return;
    }
    await AsyncStorage.setItem(CODE_KEY, normCode).catch(() => {});
    setPin("");
    router.replace("/");
  };

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
      <Pressable onPress={() => router.replace("/")} accessibilityRole="button" style={s.back} hitSlop={10}>
        <Icon name="back" size={22} color={c.ink} />
        <Text style={[s.backText, { color: c.ink }]}>{t("crew.login.back")}</Text>
      </Pressable>
      <Text style={[s.title, { color: c.ink }]}>{t("crew.login.title")}</Text>
      <Text style={[s.lead, { color: c.mut }]}>{t("crew.login.lead")}</Text>

      <View style={{ gap: 6 }}>
        <Text style={[s.label, { color: c.ink }]}>{t("crew.login.code")}</Text>
        <TextInput
          testID="crew-code"
          value={code}
          onChangeText={setCode}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={8}
          placeholder="RIB-4821"
          placeholderTextColor={c.mut}
          accessibilityLabel={t("crew.login.code")}
          style={[s.input, { borderColor: c.ink, color: c.ink }]}
        />
      </View>
      <View style={{ gap: 6 }}>
        <Text style={[s.label, { color: c.ink }]}>{t("crew.login.pin")}</Text>
        <TextInput
          testID="crew-pin"
          value={pin}
          onChangeText={(v) => setPin(v.replace(/\D/g, "").slice(0, 6))}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={6}
          placeholder="••••••"
          placeholderTextColor={c.mut}
          accessibilityLabel={t("crew.login.pin")}
          style={[s.input, s.pin, { borderColor: c.ink, color: c.ink }]}
        />
      </View>
      {error && <Text style={[s.error, { color: c.bad }]} accessibilityRole="alert">{t(error)}</Text>}
      <Pressable
        testID="crew-enter"
        style={({ pressed }) => [s.button, { backgroundColor: c.acc }, (pressed || busy) && { opacity: 0.8 }]}
        onPress={submit}
        disabled={busy}
        accessibilityRole="button"
      >
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>{t("crew.login.enter")}</Text>}
      </Pressable>
      <Text style={[s.help, { color: c.mut }]}>{t("crew.login.help")}</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  wrap: { flexGrow: 1, padding: 24, paddingTop: 64, gap: 16 },
  back: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 48 },
  backText: { fontFamily: FONT.semibold, fontSize: 17 },
  title: { fontSize: 28, fontFamily: FONT.black, letterSpacing: -0.5 },
  lead: { fontSize: 18, fontFamily: FONT.regular, lineHeight: 26 },
  label: { fontSize: 18, fontFamily: FONT.bold },
  input: { borderWidth: 2, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14, fontSize: 26, fontFamily: FONT.bold, minHeight: 64, letterSpacing: 2 },
  pin: { letterSpacing: 8 },
  error: { fontFamily: FONT.bold, fontSize: 17 },
  button: { borderRadius: 14, paddingVertical: 18, alignItems: "center", justifyContent: "center", minHeight: 72 },
  buttonText: { color: "#fff", fontFamily: FONT.bold, fontSize: 22 },
  help: { fontSize: 16, fontFamily: FONT.regular, lineHeight: 23 },
});
