import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator, Animated, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from "react-native";
import type { IconName } from "@easyhouse/shared";
import type { MessageKey } from "@easyhouse/i18n";
import { FONT, RADIUS, useColors, useThemeMode, type Colors } from "@/lib/theme";
import { useI18n } from "@/lib/i18n";
import { Icon, type AppIconName } from "./Icon";

// Componentes do protótipo v2 adaptados a React Native (classes .card, .btn, .chip, .bd, .panel, .note,
// .stat, .list/.item, .kv do globals.css da web). Todos leem as cores do tema e da área atual.

type Tone = "default" | "mut" | "acc" | "eco" | "warn" | "bad";
const toneColor = (c: Colors, tone: Tone) =>
  ({ default: c.ink, mut: c.mut, acc: c.acc2, eco: c.eco, warn: c.warn, bad: c.bad })[tone];

export function T({ children, style, tone = "default", weight = "regular", size = 15.5, numberOfLines, center }: {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  tone?: Tone;
  weight?: keyof typeof FONT;
  size?: number;
  numberOfLines?: number;
  center?: boolean;
}) {
  const c = useColors();
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[{ color: toneColor(c, tone), fontFamily: FONT[weight], fontSize: size, lineHeight: Math.round(size * 1.45) }, center && { textAlign: "center" }, style]}
    >
      {children}
    </Text>
  );
}

export function H1({ children }: { children: ReactNode }) {
  return <T weight="bold" size={26} style={{ letterSpacing: -0.6, lineHeight: 30, marginBottom: 6 }}>{children}</T>;
}
export function H2({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <T weight="bold" size={17.5} style={[{ letterSpacing: -0.2, marginBottom: 6 }, style]}>{children}</T>;
}
export function Note({ children, tone = "mut", style }: { children: ReactNode; tone?: Tone; style?: StyleProp<TextStyle> }) {
  return <T size={13} tone={tone} style={style}>{children}</T>;
}

/** Ecrã com scroll, margens e "puxar para atualizar". */
export function Screen({ children, onRefresh, refreshing = false, padded = true }: {
  children: ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
  padded?: boolean;
}) {
  const c = useColors();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={padded ? { padding: 16, paddingBottom: 32, gap: 14 } : undefined}
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.acc} /> : undefined}
    >
      {children}
    </ScrollView>
  );
}

export function Card({ children, style, tint, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; tint?: boolean; onPress?: () => void }) {
  const c = useColors();
  const box = [s.card, { borderColor: c.line, backgroundColor: tint ? c.pan : c.bg }, style];
  if (onPress) {
    return <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [box, pressed && { borderColor: c.line2 }]}>{children}</Pressable>;
  }
  return <View style={box}>{children}</View>;
}

export function Row({ children, style, gap = 8 }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap }, style]}>{children}</View>;
}

export function Button({ label, onPress, variant = "primary", icon, disabled, busy, small, style }: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "ghost" | "eco" | "bad";
  icon?: AppIconName;
  disabled?: boolean;
  busy?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const bg = { primary: c.acc, ghost: c.bg, eco: c.mint, bad: c.bad }[variant];
  const fg = variant === "ghost" ? c.ink : "#ffffff";
  const off = disabled || busy;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(off), busy: Boolean(busy) }}
      style={({ pressed }) => [
        s.btn,
        small && s.btnSmall,
        { backgroundColor: bg, borderColor: variant === "ghost" ? c.line2 : "transparent" },
        pressed && { opacity: 0.85 },
        off && { opacity: 0.45 },
        style,
      ]}
    >
      {busy ? <ActivityIndicator color={fg} /> : (
        <>
          {icon && <Icon name={icon} size={17} color={fg} />}
          <Text style={{ color: fg, fontFamily: FONT.semibold, fontSize: small ? 14 : 15 }}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(selected) }}
      style={[s.chip, { borderColor: selected ? c.acc : c.line2, backgroundColor: selected ? c.acct : c.bg }]}
    >
      <Text style={{ color: selected ? c.acc2 : c.ink, fontFamily: FONT.semibold, fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

/** Etiqueta pequena (.bd): eco, ver(ificado), cg (Casa Garantida), warn, bad. */
export function Badge({ label, kind }: { label: string; kind?: "eco" | "ver" | "cg" | "warn" | "bad" }) {
  const dark = useThemeMode().scheme === "dark";
  const c = useColors();
  const map = {
    eco: [c.ecob, c.eco], ver: [dark ? "#18213a" : "#eef2fb", dark ? "#a9c0f5" : "#1f4fb8"],
    cg: [dark ? "#2b2210" : "#fbf3e6", dark ? "#f2b866" : "#8f5300"], warn: [c.warnb, c.warn], bad: [c.warnb, c.bad],
  } as const;
  const [bg, fg] = kind ? map[kind] : [c.pan, c.mut];
  return (
    <View style={[s.bd, { backgroundColor: bg, borderColor: kind ? "transparent" : c.line }]}>
      <Text style={{ color: fg, fontFamily: FONT.semibold, fontSize: 12.5 }}>{label}</Text>
    </View>
  );
}

/** Contador redondo dos separadores (cnt do protótipo). */
export function Count({ n }: { n: number }) {
  const c = useColors();
  if (!n) return null;
  return (
    <View style={[s.count, { backgroundColor: c.acc }]}>
      <Text style={{ color: "#fff", fontFamily: FONT.bold, fontSize: 11 }}>{n > 99 ? "99+" : n}</Text>
    </View>
  );
}

export function Panel({ title, children, tint, style }: { title?: string; children: ReactNode; tint?: boolean; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return (
    <View style={[s.panel, { borderColor: c.line, backgroundColor: tint ? c.pan : c.bg }, style]}>
      {title ? <H2>{title}</H2> : null}
      {children}
    </View>
  );
}

/** Números em destaque (.stats / .stat). */
export function Stats({ items }: { items: { value: string; label: string }[] }) {
  const c = useColors();
  return (
    <View style={[s.stats, { borderColor: c.line }]}>
      {items.map((it, i) => (
        <View key={i} style={[s.stat, { borderColor: c.line }]}>
          <T weight="bold" size={22} style={{ letterSpacing: -0.6 }}>{it.value}</T>
          <T size={13} tone="mut">{it.label}</T>
        </View>
      ))}
    </View>
  );
}

/** Lista com linhas separadas por traço fino (.list / .item). */
export function List({ children }: { children: ReactNode }) {
  const c = useColors();
  return <View style={[s.list, { borderColor: c.line }]}>{children}</View>;
}
export function Item({ children, last, onPress }: { children: ReactNode; last?: boolean; onPress?: () => void }) {
  const c = useColors();
  const style = [s.item, { borderColor: c.line, backgroundColor: c.bg }, last && { borderBottomWidth: 0 }];
  if (onPress) return <Pressable style={style} onPress={onPress} accessibilityRole="button">{children}</Pressable>;
  return <View style={style}>{children}</View>;
}

/** Linha de três valores (.kv). */
export function KV({ items }: { items: { label: string; value: string }[] }) {
  const c = useColors();
  return (
    <View style={[s.kv, { borderColor: c.line }]}>
      {items.map((it, i) => (
        <View key={i} style={[s.kvCell, { borderColor: c.line }, i === items.length - 1 && { borderRightWidth: 0 }]}>
          <T weight="bold" size={15}>{it.value}</T>
          <T size={12.5} tone="mut">{it.label}</T>
        </View>
      ))}
    </View>
  );
}

export function Empty({ icon, title, body, children }: { icon?: IconName; title: string; body?: string; children?: ReactNode }) {
  const c = useColors();
  return (
    <View style={[s.empty, { borderColor: c.line }]}>
      {icon && <Icon name={icon} size={40} color={c.mut} strokeWidth={1.4} />}
      <T weight="bold" size={17} center>{title}</T>
      {body ? <T tone="mut" center>{body}</T> : null}
      {children}
    </View>
  );
}

export function Field({ label, error, ...props }: TextInputProps & { label: string; error?: string | null }) {
  const c = useColors();
  return (
    <View style={{ gap: 4 }}>
      <T size={14} weight="semibold">{label}</T>
      <TextInput
        placeholderTextColor={c.mut}
        accessibilityLabel={label}
        {...props}
        style={[s.input, { borderColor: error ? c.bad : c.line2, color: c.ink, backgroundColor: c.bg }, props.multiline && { minHeight: 90, textAlignVertical: "top" }, props.style]}
      />
      {error ? <T size={13} tone="bad">{error}</T> : null}
    </View>
  );
}

/** Caixa de verificação simples (checklists, termos). */
export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={() => onChange(!checked)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      style={{ flexDirection: "row", gap: 10, alignItems: "flex-start", paddingVertical: 6 }}
    >
      <View style={[s.box, { borderColor: checked ? c.mint : c.line2, backgroundColor: checked ? c.mint : c.bg }]}>
        {checked && <Icon name="check" size={14} color="#fff" strokeWidth={2.6} />}
      </View>
      <T style={[{ flex: 1 }, checked && { color: c.mut }]}>{label}</T>
    </Pressable>
  );
}

/** Estado de carregamento ou erro de leitura de dados (com "Tentar de novo"). */
export function Loading({ error, onRetry }: { error?: MessageKey | null; onRetry?: () => void }) {
  const c = useColors();
  const { t } = useI18n();
  if (!error) return <ActivityIndicator style={{ marginTop: 40 }} color={c.acc} />;
  return (
    <Empty icon="alert" title={t(error)}>
      {onRetry && <Button label={t("mobile.retry")} variant="ghost" onPress={onRetry} />}
    </Empty>
  );
}

/** Linha de estado (.track): passos feitos, atual e por fazer. */
export function Track({ steps, current }: { steps: string[]; current: number }) {
  const c = useColors();
  return (
    <View style={[s.track, { borderColor: c.line }]}>
      {steps.map((label, i) => {
        const done = i < current;
        const now = i === current;
        return (
          <View key={i} style={[s.trackStep, { borderColor: c.line, backgroundColor: now ? c.acct : c.bg }, i === steps.length - 1 && { borderRightWidth: 0 }]}>
            <View style={[s.dot, { backgroundColor: done ? c.mint : now ? c.acc : c.line2 }]}>
              {done && <Icon name="check" size={10} color="#fff" strokeWidth={3} />}
            </View>
            <T size={11.5} weight={now ? "bold" : "regular"} tone={done || now ? "default" : "mut"} center>{label}</T>
          </View>
        );
      })}
    </View>
  );
}

// --- Toast (aviso curto em baixo, como o .toast do protótipo) -------------------------------------------

const ToastContext = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [opacity] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const show = useCallback((m: string) => {
    setMsg(m);
    clearTimeout(timer.current);
    Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    timer.current = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => setMsg(null));
    }, 2800);
  }, [opacity]);
  return (
    <ToastContext.Provider value={show}>
      {children}
      {msg !== null && (
        <Animated.View pointerEvents="none" style={[s.toast, { opacity }]} accessibilityLiveRegion="polite">
          <Text style={{ color: "#fff", fontFamily: FONT.semibold, fontSize: 14.5 }}>{msg}</Text>
        </Animated.View>
      )}
    </ToastContext.Provider>
  );
}

const s = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: RADIUS.md, padding: 16, gap: 10 },
  btn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1, borderRadius: RADIUS.sm, paddingVertical: 10, paddingHorizontal: 16, minHeight: 44 },
  btnSmall: { minHeight: 36, paddingVertical: 6, paddingHorizontal: 12 },
  chip: { borderWidth: 1, borderRadius: RADIUS.sm, paddingVertical: 7, paddingHorizontal: 12, minHeight: 38, justifyContent: "center" },
  bd: { borderWidth: 1, borderRadius: 5, paddingVertical: 2, paddingHorizontal: 8, alignSelf: "flex-start" },
  count: { minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 5, alignItems: "center", justifyContent: "center" },
  panel: { borderWidth: 1, borderRadius: RADIUS.md, padding: 16, gap: 8 },
  stats: { flexDirection: "row", flexWrap: "wrap", borderWidth: 1, borderRadius: RADIUS.md, overflow: "hidden" },
  stat: { flexGrow: 1, flexBasis: "45%", padding: 14, borderRightWidth: 1, borderBottomWidth: 1, marginRight: -1, marginBottom: -1 },
  list: { borderWidth: 1, borderRadius: RADIUS.md, overflow: "hidden" },
  item: { borderBottomWidth: 1, paddingVertical: 12, paddingHorizontal: 14, gap: 6 },
  kv: { flexDirection: "row", borderWidth: 1, borderRadius: RADIUS.sm },
  kvCell: { flex: 1, padding: 8, borderRightWidth: 1 },
  empty: { borderWidth: 1, borderStyle: "dashed", borderRadius: RADIUS.md, padding: 24, alignItems: "center", gap: 10 },
  input: { borderWidth: 1, borderRadius: RADIUS.sm, paddingHorizontal: 12, paddingVertical: 10, fontFamily: FONT.regular, fontSize: 15.5, minHeight: 44 },
  box: { width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, alignItems: "center", justifyContent: "center", marginTop: 2 },
  track: { flexDirection: "row", borderWidth: 1, borderRadius: 10, overflow: "hidden" },
  trackStep: { flex: 1, alignItems: "center", gap: 6, paddingVertical: 10, paddingHorizontal: 4, borderRightWidth: 1 },
  dot: { width: 16, height: 16, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  toast: { position: "absolute", left: 20, right: 20, bottom: 96, backgroundColor: "#1b2420", borderRadius: 10, paddingVertical: 11, paddingHorizontal: 16, alignItems: "center" },
});
