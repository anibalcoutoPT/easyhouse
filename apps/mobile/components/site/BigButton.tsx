import { Pressable, StyleSheet, Text, View } from "react-native";
import { FONT, useColors } from "@/lib/theme";
import { Icon, type AppIconName } from "@/components/Icon";

/**
 * Botão grande da obra (usável com luvas): ícone + uma palavra, ≥ 64 px de altura, contraste alto,
 * a crescer com a letra do sistema (sem alturas fixas que cortem o texto).
 */
export function BigButton({ label, icon, onPress, tone = "default", disabled, hint, testID }: {
  label: string;
  icon: AppIconName;
  onPress: () => void;
  tone?: "default" | "primary" | "warn" | "bad" | "eco";
  disabled?: boolean;
  hint?: string;
  testID?: string;
}) {
  const c = useColors();
  const solid = tone !== "default";
  const bg = { default: c.bg, primary: c.acc, warn: c.warn, bad: c.bad, eco: c.mint }[tone];
  const fg = solid ? "#ffffff" : c.ink;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: Boolean(disabled) }}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, borderColor: solid ? bg : c.ink },
        pressed && { opacity: 0.8, transform: [{ scale: 0.98 }] },
        disabled && { opacity: 0.4 },
      ]}
    >
      <Icon name={icon} size={36} color={fg} strokeWidth={2.2} />
      <View style={{ flexShrink: 1 }}>
        <Text style={[s.label, { color: fg }]}>{label}</Text>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  btn: {
    flexGrow: 1, flexBasis: "45%", minHeight: 96, borderWidth: 2, borderRadius: 14,
    alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 14, paddingHorizontal: 10,
  },
  label: { fontFamily: FONT.bold, fontSize: 20, textAlign: "center" },
});
