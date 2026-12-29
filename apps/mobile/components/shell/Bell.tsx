import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import type { MessageKey } from "@easyhouse/i18n";
import { FONT, useColors } from "@/lib/theme";
import { useI18n } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";
import { Icon } from "@/components/Icon";
import { Sheet } from "@/components/Sheet";
import { Button, Note, T } from "@/components/ui";

// Avisos dentro da app com contador em tempo real (Supabase Realtime, filtrado pelo próprio utilizador; o RLS
// volta a garantir). Funciona também no Expo Go, onde as notificações push remotas não chegam (Android).
async function fetchItems(): Promise<Item[]> {
  const { data } = await supabase.from("notifications").select("id, kind, params, url, created_at, read_at")
    .order("created_at", { ascending: false }).limit(20);
  return (data ?? []) as Item[];
}

interface Item { id: string; kind: string; params: Record<string, string | number>; url: string | null; created_at: string; read_at: string | null }

export function Bell({ userId }: { userId: string }) {
  const c = useColors();
  const router = useRouter();
  const { t, locale } = useI18n();
  const [items, setItems] = useState<Item[]>([]);
  const [open, setOpen] = useState(false);

  const load = useCallback(() => {
    void fetchItems().then(setItems);
  }, []);

  useEffect(() => {
    // Nome único por montagem: o realtime-js devolve o canal que já existe com o mesmo nome; ao voltar a montar
    // (navegação, Strict Mode, Fast Refresh) esse canal antigo está a ser removido e as alterações deixavam de chegar.
    const ch = supabase.channel(`avisos-${userId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, load)
      .subscribe();
    let alive = true;
    void fetchItems().then((x) => { if (alive) setItems(x); });
    return () => {
      alive = false;
      void supabase.removeChannel(ch);
    };
  }, [userId, load]);

  const unread = items.filter((i) => !i.read_at).length;
  const markRead = async (ids?: string[]) => {
    await supabase.rpc("mark_notifications_read", { p_ids: ids ?? null });
    void load();
  };
  const when = (iso: string) => new Date(iso).toLocaleString(locale === "en" ? "en-GB" : "pt-PT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={t("notif.open", { n: unread })} hitSlop={8}
        style={[s.btn, { borderColor: c.line2 }]}>
        <Icon name="bell" size={18} color={c.ink} />
        {unread > 0 && <View style={[s.n, { backgroundColor: c.bad }]}><Text style={s.nTx}>{unread > 9 ? "9+" : unread}</Text></View>}
      </Pressable>
      <Sheet open={open} onClose={() => setOpen(false)} title={t("notif.heading")}>
        {unread > 0 && <Button small variant="ghost" label={t("notif.markAll")} onPress={() => markRead()} />}
        {items.length === 0 && <Note>{t("notif.none")}</Note>}
        {items.map((i) => (
          <Pressable key={i.id} accessibilityRole="button"
            onPress={() => {
              setOpen(false);
              if (!i.read_at) void markRead([i.id]);
              if (i.url?.startsWith("/") && !i.url.startsWith("//")) router.push(i.url as Href);
            }}
            style={[s.item, { borderColor: c.line, backgroundColor: i.read_at ? c.bg : c.acct }]}>
            <T weight={i.read_at ? "regular" : "semibold"}>{t(i.kind as MessageKey, i.params ?? {})}</T>
            <Note>{when(i.created_at)}</Note>
          </Pressable>
        ))}
      </Sheet>
    </>
  );
}

const s = StyleSheet.create({
  btn: { width: 38, height: 36, borderWidth: 1, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  n: { position: "absolute", top: -6, right: -6, minWidth: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  nTx: { color: "#fff", fontFamily: FONT.bold, fontSize: 11 },
  item: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 2 },
});
