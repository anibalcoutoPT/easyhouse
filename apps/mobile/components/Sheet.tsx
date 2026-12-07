import type { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/lib/theme";
import { useI18n } from "@/lib/i18n";
import { H2 } from "./ui";

/** Folha que sobe de baixo (o .modal do protótipo em mobile): perfis, formulários, menus. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  const c = useColors();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <Pressable style={s.backdrop} onPress={onClose} accessibilityLabel={t("common.close")} accessibilityRole="button" />
        <View style={[s.sheet, { backgroundColor: c.bg, borderColor: c.line, paddingBottom: insets.bottom + 16 }]} accessibilityViewIsModal>
          <View style={s.head}>
            <View style={{ flex: 1 }}>{title ? <H2 style={{ marginBottom: 0 }}>{title}</H2> : null}</View>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel={t("common.close")}>
              <View style={[s.x, { borderColor: c.line2 }]}>
                <View style={[s.xa, { backgroundColor: c.ink }]} />
                <View style={[s.xb, { backgroundColor: c.ink }]} />
              </View>
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 8 }}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(18,24,21,.45)" },
  sheet: { maxHeight: "88%", borderTopLeftRadius: 16, borderTopRightRadius: 16, borderWidth: 1, paddingHorizontal: 16, paddingTop: 14 },
  head: { flexDirection: "row", alignItems: "center", marginBottom: 12, gap: 12 },
  x: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  xa: { position: "absolute", width: 14, height: 1.8, transform: [{ rotate: "45deg" }] },
  xb: { position: "absolute", width: 14, height: 1.8, transform: [{ rotate: "-45deg" }] },
});
