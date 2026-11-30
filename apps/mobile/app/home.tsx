import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect } from "expo-router";
import { canOpenArea, type Area } from "@easyhouse/shared";
import { LOCALES } from "@easyhouse/i18n";
import { supabase } from "@/lib/supabase";
import { useSessionAccess } from "@/lib/access";
import { useI18n } from "@/lib/i18n";

const AREAS: { area: Area; color: string; title: "home.build.title" | "home.services.title"; body: "home.build.body" | "home.services.body" }[] = [
  { area: "build", color: "#2343e8", title: "home.build.title", body: "home.build.body" },
  { area: "services", color: "#f2552c", title: "home.services.title", body: "home.services.body" },
];

export default function Home() {
  const { t, locale, setLocale } = useI18n();
  const { session, access, loading } = useSessionAccess();
  if (!loading && !session) return <Redirect href="/" />;

  return (
    <ScrollView contentContainerStyle={s.wrap}>
      <View style={s.top}>
        <Text style={s.logo}>{t("app.name")}</Text>
        <Pressable onPress={() => setLocale(LOCALES[(LOCALES.indexOf(locale) + 1) % LOCALES.length]!)}>
          <Text style={s.lang}>{locale.toUpperCase()}</Text>
        </Pressable>
      </View>

      {AREAS.map(({ area, color, title, body }) => {
        const open = access ? canOpenArea(access, area) : false;
        return (
          <View key={area} style={[s.card, { backgroundColor: open ? color : "#c9c6be" }]}>
            <Text style={s.cardTitle}>{open ? "" : "🔒 "}{t(title)}</Text>
            <Text style={s.cardBody}>{open ? t(body) : t("area.locked.body")}</Text>
          </View>
        );
      })}
      {/* Fase 7: ecrãs de pesquisa, pedido, pagamento, avaliação, a minha obra e mensagens. */}

      <Pressable onPress={() => supabase.auth.signOut()}>
        <Text style={s.logout}>{t("nav.logout")}</Text>
      </Pressable>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  wrap: { padding: 24, paddingTop: 64, gap: 16 },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  logo: { fontSize: 26, fontWeight: "800", color: "#12142b" },
  lang: { fontWeight: "700", padding: 8 },
  card: { borderRadius: 24, padding: 24 },
  cardTitle: { color: "#fff", fontSize: 20, fontWeight: "800" },
  cardBody: { color: "#fff", marginTop: 8, opacity: 0.92 },
  logout: { textAlign: "center", marginTop: 24, fontWeight: "600" },
});
