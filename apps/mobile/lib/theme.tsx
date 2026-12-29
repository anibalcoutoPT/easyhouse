import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Area } from "@easyhouse/shared";

// Tokens do protótipo v2 ("caderno de obra"), iguais a apps/web/src/app/globals.css (light-dark(claro, escuro)).
// A cor de acento muda com a área: azul-azulejo em Construir, ocre em Serviços ([data-area="services"] na web).

const LIGHT = {
  bg: "#ffffff", ink: "#1b2420", mut: "#59645e", line: "#e2e5e0", line2: "#cfd4cd", pan: "#f5f6f3",
  acc: "#1f4fb8", acc2: "#1f4fb8", acct: "#eef2fb", mint: "#2f7d4a", eco: "#276b3e", ecob: "#e9f4ec",
  warn: "#8a5300", warnb: "#fbf2e1", bad: "#b3261e", ground: "#eef0ec", wall: "#ffffff", roof: "#46514b",
  roomf: "#ffffff", glass: "#dfe8f5", grid: "#eceee9", onAcc: "#ffffff",
};
const DARK: typeof LIGHT = {
  bg: "#121614", ink: "#eceeea", mut: "#a3ada7", line: "#2a302c", line2: "#3a413c", pan: "#191e1b",
  acc: "#5d86e6", acc2: "#a9c0f5", acct: "#18213a", mint: "#3f9a5e", eco: "#86d3a0", ecob: "#16291d",
  warn: "#f0b860", warnb: "#30260f", bad: "#ff9a90", ground: "#1c221e", wall: "#1d2320", roof: "#5c6862",
  roomf: "#171c19", glass: "#24324a", grid: "#1f2421", onAcc: "#ffffff",
};
const WORK = {
  light: { acc: "#a3412a", acc2: "#86321f", acct: "#fbefeb" },
  dark: { acc: "#e2805f", acc2: "#f0a388", acct: "#2c1a14" },
};
const SERVICES = {
  light: { acc: "#a35f00", acc2: "#8f5300", acct: "#fbf3e6" },
  dark: { acc: "#e09a2e", acc2: "#f2b866", acct: "#2b2210" },
};

export type Colors = typeof LIGHT;
export type ThemeMode = "system" | "light" | "dark";

export const FONT = {
  regular: "SchibstedGrotesk_400Regular",
  medium: "SchibstedGrotesk_500Medium",
  semibold: "SchibstedGrotesk_600SemiBold",
  bold: "SchibstedGrotesk_700Bold",
  black: "SchibstedGrotesk_800ExtraBold",
} as const;

export const RADIUS = { sm: 8, md: 12, lg: 14 } as const;

export function colorsFor(scheme: "light" | "dark", area: Area): Colors {
  const base = scheme === "dark" ? DARK : LIGHT;
  if (area === "work") return { ...base, ...WORK[scheme] };
  return area === "services" ? { ...base, ...SERVICES[scheme] } : base;
}

const KEY = "easyhouse-theme";

const ThemeContext = createContext<{
  mode: ThemeMode;
  scheme: "light" | "dark";
  setMode: (m: ThemeMode) => void;
}>({ mode: "system", scheme: "light", setMode: () => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>("system");

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => {
      if (v === "light" || v === "dark" || v === "system") setModeState(v);
    });
  }, []);

  const value = useMemo(() => ({
    mode,
    scheme: (mode === "system" ? (system === "dark" ? "dark" : "light") : mode) as "light" | "dark",
    setMode: (m: ThemeMode) => {
      setModeState(m);
      AsyncStorage.setItem(KEY, m);
    },
  }), [mode, system]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useThemeMode = () => useContext(ThemeContext);

/** Área atual (Construir / Serviços): decide a cor de acento. Definida pelo layout de cada área. */
const AreaContext = createContext<Area>("build");
export const AreaProvider = AreaContext.Provider;
export const useArea = () => useContext(AreaContext);

/** Cores do tema atual, já com o acento da área. */
export function useColors(): Colors {
  const { scheme } = useThemeMode();
  const area = useArea();
  return useMemo(() => colorsFor(scheme, area), [scheme, area]);
}
