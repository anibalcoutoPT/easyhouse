import { View } from "react-native";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";
import { useColors } from "@/lib/theme";

// Porta de apps/web/src/components/drawings/HouseSvg.tsx (houseSVG(stages) do protótipo) para react-native-svg:
// alçado da casa que se constrói uma camada por etapa. `done` = etapas pagas antes da primeira por pagar (0–7).
// Camadas feitas a 100 %, a etapa atual a 38 % e tracejada, as seguintes escondidas; a grua some no fim.
export const HOUSE_STAGES = 7;

export function stagesDone(stages: readonly string[], paid = "paid"): number {
  const k = stages.findIndex((s) => s !== paid);
  return k < 0 ? HOUSE_STAGES : k;
}

export function HouseSvg({ done, label, maxWidth = 560 }: { done: number; label: string; maxWidth?: number }) {
  const c = useColors();
  const cur = Math.max(0, Math.min(HOUSE_STAGES, done));
  const L = (i: number) => (i < cur ? 1 : i === cur ? 0.38 : 0);
  const dash = (i: number) => (i === cur ? "5 4" : undefined);
  const ink = { stroke: c.ink } as const;

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: "100%", maxWidth, aspectRatio: 4 / 3, alignSelf: "center" }}>
      <Svg width="100%" height="100%" viewBox="0 0 400 300">
        <Rect x="0" y="250" width="400" height="50" fill={c.ground} />
        <Path d="M0 250h400" {...ink} strokeOpacity={0.6} strokeWidth={1.5} />
        {/* grua */}
        <G opacity={cur < HOUSE_STAGES ? 1 : 0}>
          <Path d="M352 250V64M300 70h96M352 64l-10 6M330 70v26" stroke={c.acc} strokeWidth={3} fill="none" />
          <Path d="M326 96h8v8h-8z" fill={c.acc} />
        </G>
        {/* 1. adjudicação e estaleiro */}
        <G opacity={L(0)} strokeDasharray={dash(0)}>
          <Path d="M60 250v-22M66 250v-22M58 236h12M330 250v-22M336 250v-22M328 236h12" stroke={c.mut} strokeWidth={2} />
        </G>
        {/* 2. fundações */}
        <G opacity={L(1)}>
          <Rect x="88" y="236" width="224" height="14" rx="2" fill={c.roof} fillOpacity={0.55} strokeDasharray={dash(1)} />
        </G>
        {/* 3. estrutura */}
        <G opacity={L(2)} {...ink} strokeOpacity={0.55} strokeWidth={2.5} fill="none" strokeDasharray={dash(2)}>
          <Path d="M96 236V140M164 236V140M236 236V140M304 236V140M96 188h208M96 140h208M84 142l116-74 116 74" />
        </G>
        {/* 4. cobertura e envolvente */}
        <G opacity={L(3)}>
          <Rect x="96" y="140" width="208" height="96" fill={c.wall} {...ink} strokeOpacity={0.7} strokeWidth={1.5} strokeDasharray={dash(3)} />
          <Path d="M80 144l120-80 120 80z" fill={c.roof} strokeDasharray={dash(3)} />
          <Path d="M80 144l120-80 120 80" {...ink} strokeOpacity={0.7} strokeWidth={1.5} fill="none" />
        </G>
        {/* 5. instalações: painéis solares e bomba de calor */}
        <G opacity={L(4)}>
          <Path d="M150 116l34-22 30 0-34 22z M208 116l34-22 30 0-34 22z" fill={c.ink} opacity={0.8} />
          <Rect x="306" y="214" width="26" height="22" rx="3" fill={c.pan} stroke={c.mut} />
          <Circle cx="319" cy="225" r="6" fill="none" stroke={c.mut} />
        </G>
        {/* 6. acabamentos: janelas e porta */}
        <G opacity={L(5)}>
          {[[116, 156], [244, 156], [116, 198], [244, 198]].map(([x, y]) => (
            <Rect key={`${x}-${y}`} x={x} y={y} width="40" height="26" rx="3" fill={c.glass} {...ink} strokeOpacity={0.6} strokeWidth={1.2} />
          ))}
          <Rect x="182" y="190" width="36" height="46" rx="3" fill={c.acc} />
          <Circle cx="211" cy="214" r="2.5" fill="#fff" />
        </G>
        {/* 7. conclusão: jardim, caminho e bandeira */}
        <G opacity={L(6)}>
          <Circle cx="72" cy="238" r="14" fill={c.mint} />
          <Circle cx="56" cy="244" r="9" fill={c.mint} opacity={0.8} />
          <Circle cx="336" cy="240" r="12" fill={c.mint} />
          <Path d="M190 250l-14 50h48l-14-50z" fill={c.line2} />
          <Path d="M200 64V30" stroke={c.ink} strokeWidth={2} />
          <Path d="M200 30h34l-8 8 8 8h-34z" fill={c.mint} />
        </G>
      </Svg>
    </View>
  );
}
