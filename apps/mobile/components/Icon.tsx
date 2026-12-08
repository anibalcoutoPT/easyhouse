import Svg, { Path } from "react-native-svg";
import type { IconName } from "@easyhouse/shared";

// Ícones de traço do protótipo (IC + svgi), os mesmos caminhos de apps/web/src/components/ui/Icon.tsx.
// Decorativos: o texto ao lado dá o significado.
/** Ícones do protótipo mais os que só a app usa (câmara nas vistorias). */
export type AppIconName = IconName | "camera" | "box" | "clock" | "plus" | "send" | "bell";

const PATHS: Record<AppIconName, string> = {
  back: "M15 5l-7 7 7 7",
  home: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  search: "M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM21 21l-5-5",
  calc: "M6 3h12v18H6zM9 7h6M9 11h2M13 11h2M9 15h2M13 15h2",
  doc: "M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5",
  build: "M3 21h18M5 21V10l7-6 7 6v11M9 21v-6h6v6",
  folder: "M3 6h6l2 2h10v11H3z",
  camera: "M3 8h4l2-3h6l2 3h4v12H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8",
  box: "M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10",
  clock: "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 7v5l3 2",
  plus: "M12 5v14M5 12h14",
  send: "M4 12l16-8-6 16-2-7z",
  bell: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0",
  chat: "M4 5h16v11H9l-5 4z",
  spark: "M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z",
  users: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3 3-5 6-5s6 2 6 5M17 11a2.5 2.5 0 1 0 0-5M21 19c0-2.5-1.5-4-4-4.5",
  inbox: "M3 13l3-8h12l3 8v6H3zM3 13h5l1 2h6l1-2h5",
  cal: "M4 6h16v14H4zM4 10h16M9 3v5M15 3v5",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  check: "M4 12l5 5L20 6",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  alert: "M12 3l10 18H2zM12 10v5M12 18v.5",
  euro: "M17 6a7 7 0 1 0 0 12M4 10h9M4 14h9",
  star: "M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z",
  key: "M8 15a4 4 0 1 1 3.6-5.7H21v3h-2v2h-3v-2h-4.4A4 4 0 0 1 8 15z",
  leaf: "M5 19c0-8 6-14 14-14 0 8-6 14-14 14zM5 19l7-7",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6",
  lock: "M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3",
  wrench: "M14.5 3.5a4.5 4.5 0 0 0-4.2 6.1L3.5 16.4l3 3 6.8-6.8a4.5 4.5 0 0 0 6.1-4.2l-2.7 2.7-2.6-.6-.6-2.6z",
  out: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  globe: "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z",
};

/** Ícone extra da app: "Mais" (três pontos), para os separadores que não cabem na barra. */
const MORE = "M5 12h.01M12 12h.01M19 12h.01";

export function Icon({ name, size = 20, color, strokeWidth = 1.7 }: {
  name: AppIconName | "more";
  size?: number;
  color: string;
  strokeWidth?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessibilityElementsHidden importantForAccessibility="no">
      <Path
        d={name === "more" ? MORE : PATHS[name]}
        stroke={color}
        strokeWidth={name === "more" ? 3 : strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
