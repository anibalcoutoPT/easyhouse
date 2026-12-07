import { View } from "react-native";
import type { AccountRequestStatus } from "@easyhouse/shared";
import { useColors } from "@/lib/theme";
import { useI18n } from "@/lib/i18n";
import { Icon } from "./Icon";
import { T } from "./ui";

// Porta de Timeline da web (regTimeline(r)): Conta criada → Documentos em análise → Conta ativa (ou não aprovado).
export function RegTimeline({ status, created, sla }: { status: AccountRequestStatus; created: string; sla: string }) {
  const c = useColors();
  const { t } = useI18n();
  const steps: [string, string, "done" | "now" | "wait" | "bad" | ""][] = [
    [t("reg.tl.created"), created, "done"],
    [
      t("reg.tl.review"),
      status === "info" ? t("reg.tl.waiting") : status === "pending" ? sla : t("reg.tl.done"),
      status === "pending" ? "now" : status === "info" ? "wait" : "done",
    ],
    [
      status === "rejected" ? t("reg.tl.rejected") : t("reg.tl.active"),
      status === "approved" ? t("reg.tl.activeDone") : status === "rejected" ? t("reg.tl.seeReason") : t("reg.tl.notify"),
      status === "approved" ? "done" : status === "rejected" ? "bad" : "",
    ],
  ];
  return (
    <View style={{ gap: 0 }} accessibilityRole="list">
      {steps.map(([title, detail, state], i) => {
        const color = state === "done" ? c.mint : state === "now" ? c.acc : state === "wait" ? c.warn : state === "bad" ? c.bad : c.line2;
        return (
          <View key={title} style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ alignItems: "center", width: 22 }}>
              <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: color, alignItems: "center", justifyContent: "center" }}>
                {state === "done" && <Icon name="check" size={13} color="#fff" strokeWidth={3} />}
              </View>
              {i < steps.length - 1 && <View style={{ width: 2, flex: 1, minHeight: 20, backgroundColor: c.line }} />}
            </View>
            <View style={{ flex: 1, paddingBottom: 14 }}>
              <T weight="bold">{title}</T>
              <T size={13.5} tone={state === "bad" ? "bad" : state === "wait" ? "warn" : "mut"}>{detail}</T>
            </View>
          </View>
        );
      })}
    </View>
  );
}
