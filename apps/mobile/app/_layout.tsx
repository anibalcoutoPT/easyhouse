import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  useFonts,
  SchibstedGrotesk_400Regular,
  SchibstedGrotesk_500Medium,
  SchibstedGrotesk_600SemiBold,
  SchibstedGrotesk_700Bold,
  SchibstedGrotesk_800ExtraBold,
} from "@expo-google-fonts/schibsted-grotesk";
import { I18nProvider } from "@/lib/i18n";
import { CatalogProvider } from "@/lib/catalog";
import { ThemeProvider, colorsFor, useThemeMode } from "@/lib/theme";
import { SessionProvider } from "@/lib/session";
import { PushProvider } from "@/lib/push";
import { ToastProvider } from "@/components/ui";

function Root() {
  const { scheme } = useThemeMode();
  const c = colorsFor(scheme, "build");
  return (
    <>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />
    </>
  );
}

export default function RootLayout() {
  // Letra do protótipo (Schibsted Grotesk), incluída na app. Se falhar, segue com a letra do sistema.
  const [loaded, error] = useFonts({
    SchibstedGrotesk_400Regular,
    SchibstedGrotesk_500Medium,
    SchibstedGrotesk_600SemiBold,
    SchibstedGrotesk_700Bold,
    SchibstedGrotesk_800ExtraBold,
  });
  if (!loaded && !error) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <I18nProvider>
          <CatalogProvider>
          <SessionProvider>
            <PushProvider>
              <ToastProvider>
                <Root />
              </ToastProvider>
            </PushProvider>
          </SessionProvider>
          </CatalogProvider>
        </I18nProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
