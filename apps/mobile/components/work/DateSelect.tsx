import { Row } from "@/components/ui";
import { Select } from "@/components/Select";
import { useI18n } from "@/lib/i18n";
import { View } from "react-native";

/** Data em três escolhas (dia / mês / ano), sem biblioteca de calendário. Devolve "AAAA-MM-DD" ou "". */
export function DateSelect({ label, value, onChange, years = 2 }: { label: string; value: string; onChange: (iso: string) => void; years?: number }) {
  const { locale } = useI18n();
  const [y, m, d] = value ? value.split("-") : ["", "", ""];
  const now = new Date().getFullYear();
  const set = (ny: string, nm: string, nd: string) => {
    const max = new Date(Number(ny), Number(nm), 0).getDate();
    onChange(`${ny}-${nm}-${String(Math.min(Number(nd), max)).padStart(2, "0")}`);
  };
  const pad = (n: number) => String(n).padStart(2, "0");
  const monthName = (n: number) => new Date(2026, n - 1, 15).toLocaleDateString(locale, { month: "long" });
  return (
    <Row gap={6}>
      <View style={{ flex: 1 }}>
        <Select label={label} value={d ?? ""} onChange={(v) => set(y || String(now), m || pad(new Date().getMonth() + 1), v)}
          options={Array.from({ length: 31 }, (_, i) => ({ value: pad(i + 1), label: String(i + 1) }))} />
      </View>
      <View style={{ flex: 2 }}>
        <Select label=" " value={m ?? ""} onChange={(v) => set(y || String(now), v, d || "01")}
          options={Array.from({ length: 12 }, (_, i) => ({ value: pad(i + 1), label: monthName(i + 1) }))} />
      </View>
      <View style={{ flex: 1.3 }}>
        <Select label=" " value={y ?? ""} onChange={(v) => set(v, m || pad(new Date().getMonth() + 1), d || "01")}
          options={Array.from({ length: years + 1 }, (_, i) => ({ value: String(now + i), label: String(now + i) }))} />
      </View>
    </Row>
  );
}
