import "server-only";
import { t as translate, isLocale, DEFAULT_LOCALE, type MessageKey } from "@easyhouse/i18n";
import { createServiceClient } from "@/lib/supabase/server";

// Remetente das notificações push (servidor, service role). Reclama os avisos ainda por enviar
// (push_sent_at null → now(), de uma vez, para dois envios em paralelo não repetirem), traduz para o idioma
// de cada pessoa e envia pelo serviço de push da Expo em lotes de 100. Tokens "DeviceNotRegistered" são apagados.
// Avisos sem telemóvel registado ficam só no contador da app (Realtime).
const EXPO_URL = "https://exp.host/--/api/v2/push/send";

interface Claimed { id: string; user_id: string; kind: string; params: Record<string, string | number>; url: string | null }
interface Ticket { status: "ok" | "error"; details?: { error?: string } }

export async function flushPush(): Promise<{ claimed: number; sent: number; removed: number }> {
  const db = createServiceClient();
  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const { data: pending } = await db.from("notifications").select("id").is("push_sent_at", null).gte("created_at", since).limit(300);
  const ids = (pending ?? []).map((n) => n.id as string);
  if (!ids.length) return { claimed: 0, sent: 0, removed: 0 };
  const { data: claimed } = await db.from("notifications").update({ push_sent_at: new Date().toISOString() })
    .in("id", ids).is("push_sent_at", null).select("id, user_id, kind, params, url");
  const list = (claimed ?? []) as Claimed[];
  if (!list.length) return { claimed: 0, sent: 0, removed: 0 };

  const users = [...new Set(list.map((n) => n.user_id))];
  const [{ data: tokens }, { data: profiles }] = await Promise.all([
    db.from("push_tokens").select("token, user_id").in("user_id", users),
    db.from("profiles").select("id, locale").in("id", users),
  ]);
  const locale = new Map((profiles ?? []).map((p) => [p.id as string, isLocale(p.locale) ? p.locale : DEFAULT_LOCALE]));
  const messages = list.flatMap((n) => {
    const lang = locale.get(n.user_id) ?? DEFAULT_LOCALE;
    const body = translate(n.kind as MessageKey, lang, n.params ?? {});
    return (tokens ?? []).filter((x) => x.user_id === n.user_id).map((x) => ({
      to: x.token as string, title: translate("notif.title", lang), body, sound: "default",
      data: { url: n.url ?? undefined, id: n.id },
    }));
  });

  let sent = 0;
  const dead: string[] = [];
  for (let i = 0; i < messages.length; i += 100) {
    const batch = messages.slice(i, i + 100);
    try {
      const res = await fetch(EXPO_URL, {
        method: "POST",
        signal: AbortSignal.timeout(15_000),
        headers: {
          "Content-Type": "application/json", Accept: "application/json",
          ...(process.env.EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` } : {}),
        },
        body: JSON.stringify(batch),
      });
      const tickets = ((await res.json().catch(() => ({}))) as { data?: Ticket[] }).data ?? [];
      tickets.forEach((tk, j) => {
        if (tk.status === "ok") sent += 1;
        else if (tk.details?.error === "DeviceNotRegistered") dead.push(batch[j]!.to);
      });
    } catch {
      // Expo indisponível: o aviso continua no contador da app; não se volta a tentar para não duplicar.
    }
  }
  if (dead.length) await db.from("push_tokens").delete().in("token", dead);
  return { claimed: list.length, sent, removed: dead.length };
}

/** Segredo partilhado com a BD (private.push_config). Fora de produção aceita o valor de demonstração do seed. */
export function pushSecretOk(header: string | null): boolean {
  const expected = process.env.PUSH_WEBHOOK_SECRET || (process.env.NODE_ENV !== "production" ? "local-push-secret-demo" : "");
  if (!expected || !header || header.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ header.charCodeAt(i);
  return diff === 0;
}
