import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { FONT, RADIUS, useColors } from "@/lib/theme";
import { useI18n } from "@/lib/i18n";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";
import { T } from "./ui";

/** Campo de escolha (o <select> da web): abre uma folha com as opções. */
export function Select<V extends string>({ label, value, options, onChange, placeholder, error }: {
  label: string;
  value: V | "";
  options: { value: V; label: string }[];
  onChange: (v: V) => void;
  placeholder?: string;
  error?: string | null;
}) {
  const c = useColors();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  return (
    <View style={{ gap: 4 }}>
      <T size={14} weight="semibold">{label}</T>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current?.label ?? placeholder ?? t("reg.f.choose")}`}
        style={[s.box, { borderColor: error ? c.bad : c.line2, backgroundColor: c.bg }]}
      >
        <Text style={{ flex: 1, fontFamily: FONT.regular, fontSize: 15.5, color: current ? c.ink : c.mut }}>
          {current?.label ?? placeholder ?? t("reg.f.choose")}
        </Text>
        <View style={{ transform: [{ rotate: "-90deg" }] }}><Icon name="back" size={16} color={c.mut} /></View>
      </Pressable>
      {error ? <T size={13} tone="bad">{error}</T> : null}
      <Sheet open={open} onClose={() => setOpen(false)} title={label}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => { onChange(o.value); setOpen(false); }}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={[s.opt, { borderColor: on ? c.acc : c.line, backgroundColor: on ? c.acct : c.bg }]}
            >
              <T weight={on ? "bold" : "regular"} style={{ flex: 1, color: on ? c.acc2 : c.ink }}>{o.label}</T>
              {on && <Icon name="check" size={18} color={c.acc2} />}
            </Pressable>
          );
        })}
      </Sheet>
    </View>
  );
}

const s = StyleSheet.create({
  box: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: RADIUS.sm, paddingHorizontal: 12, minHeight: 44 },
  opt: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, minHeight: 48 },
});
