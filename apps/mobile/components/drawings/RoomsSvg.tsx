import { useEffect, useState, type ReactNode } from "react";
import { AccessibilityInfo, View } from "react-native";
import Svg, { Circle, G, Path, Rect, Text as SvgText } from "react-native-svg";
import { FONT, useColors } from "@/lib/theme";
import { useI18n } from "@/lib/i18n";
import { Chip, Row } from "@/components/ui";

// Porta de apps/web/src/components/drawings/RoomsSvg.tsx (roomsSVG(sel) do protótipo): casa em corte com
// divisões tocáveis. As divisões do SVG não são focáveis pelo leitor de ecrã; com TalkBack/VoiceOver ligado
// aparecem também como botões (as mesmas opções), para a escolha ser acessível.
export const ROOM_IDS = ["roof", "bedroom", "bathroom", "living", "entrance", "kitchen", "garden"] as const;
export type RoomId = (typeof ROOM_IDS)[number];

export function RoomsSvg({ selected, onSelect }: { selected?: RoomId | null; onSelect: (room: RoomId) => void }) {
  const c = useColors();
  const { t } = useI18n();
  const [reader, setReader] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isScreenReaderEnabled().then(setReader);
    const sub = AccessibilityInfo.addEventListener("screenReaderChanged", setReader);
    return () => sub.remove();
  }, []);

  const label = (id: RoomId, x: number, y: number, on: boolean, anchor: "start" | "middle" = "start", color?: string) => (
    <SvgText x={x} y={y} fill={color ?? (on ? "#fff" : c.ink)} fontSize={14} fontFamily={FONT.semibold} textAnchor={anchor}>
      {t(`room.${id}`)}
    </SvgText>
  );

  const R = (id: RoomId, x: number, y: number, w: number, h: number, extra?: ReactNode) => {
    const on = selected === id;
    return (
      <G onPress={() => onSelect(id)}>
        <Rect x={x} y={y} width={w} height={h} fill={on ? c.acc : c.roomf} stroke={c.ink} strokeOpacity={0.35} strokeWidth={1.5} />
        {extra}
        {label(id, x + 8, y + 20, on)}
      </G>
    );
  };

  const roofOn = selected === "roof";
  const gardenOn = selected === "garden";

  return (
    <View style={{ gap: 10 }}>
      <View
        accessible={!reader}
        accessibilityLabel={t("rooms.aria")}
        importantForAccessibility={reader ? "no-hide-descendants" : "auto"}
        style={{ width: "100%", aspectRatio: 420 / 330 }}
      >
        <Svg width="100%" height="100%" viewBox="0 0 420 330">
          <Rect x="0" y="292" width="420" height="38" fill={c.ground} />
          <G onPress={() => onSelect("roof")}>
            <Path d="M30 122L210 28l180 94z" fill={roofOn ? c.acc : c.roof} stroke={c.ink} strokeOpacity={0.35} strokeWidth={1.5} />
            {label("roof", 210, 96, roofOn, "middle", "#fff")}
          </G>
          {R("bedroom", 50, 122, 160, 85, <>
            <Rect x="70" y="172" width="70" height="26" rx="4" fill={c.ink} opacity={0.12} />
            <Rect x="70" y="166" width="20" height="12" rx="3" fill={c.ink} opacity={0.18} />
          </>)}
          {R("bathroom", 210, 122, 160, 85, <>
            <Rect x="290" y="176" width="66" height="22" rx="10" fill={c.ink} opacity={0.12} />
            <Path d="M236 198v-22h14v22" fill="none" stroke={c.ink} strokeOpacity={0.25} strokeWidth={3} />
          </>)}
          {R("living", 50, 207, 125, 85, <>
            <Rect x="64" y="260" width="78" height="22" rx="6" fill={c.ink} opacity={0.12} />
            <Rect x="146" y="236" width="20" height="46" rx="2" fill={c.ink} opacity={0.08} />
          </>)}
          {R("entrance", 175, 207, 65, 85, <Rect x="191" y="236" width="32" height="56" rx="2" fill={c.ink} opacity={0.14} />)}
          {R("kitchen", 240, 207, 130, 85, <>
            <Rect x="254" y="258" width="104" height="24" fill={c.ink} opacity={0.12} />
            <Path d="M300 258v-12h10" fill="none" stroke={c.ink} strokeOpacity={0.3} strokeWidth={3} />
          </>)}
          <G onPress={() => onSelect("garden")}>
            <Rect x="0" y="292" width="420" height="38" fill={gardenOn ? c.acc : "transparent"} />
            <Circle cx="396" cy="262" r="20" fill={c.mint} />
            <Circle cx="20" cy="270" r="14" fill={c.mint} />
            {label("garden", 20, 318, gardenOn)}
          </G>
        </Svg>
      </View>
      {reader && (
        <Row>
          {ROOM_IDS.map((id) => <Chip key={id} label={t(`room.${id}`)} selected={selected === id} onPress={() => onSelect(id)} />)}
        </Row>
      )}
    </View>
  );
}
