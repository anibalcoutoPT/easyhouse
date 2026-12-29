"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useLocale, useT } from "@/lib/i18n-client";

// Avisos dentro da app (contador por Supabase Realtime). O RLS só devolve os avisos da própria pessoa.
// Os mesmos avisos seguem por push para a app (POST /api/push/enviar).
interface Item { id: string; kind: string; params: Record<string, string | number>; url: string | null; created_at: string; read_at: string | null }

export function NotificationsBell({ userId }: { userId: string }) {
  const t = useT();
  const locale = useLocale();
  const [items, setItems] = useState<Item[]>([]);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const { data } = await createClient().from("notifications").select("id, kind, params, url, created_at, read_at")
      .order("created_at", { ascending: false }).limit(20);
    setItems((data ?? []) as Item[]);
  }, []);

  useEffect(() => {
    const supabase = createClient();
    // Nome único por montagem: o realtime-js devolve o canal que já existe com o mesmo nome; ao voltar a montar
    // (navegação, Strict Mode, Fast Refresh) esse canal antigo está a ser removido e as alterações deixavam de chegar.
    const ch = supabase.channel(`avisos-${userId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, () => void load());
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) supabase.realtime.setAuth(data.session.access_token);
      ch.subscribe();
      void load();
    });
    return () => { void supabase.removeChannel(ch); };
  }, [userId, load]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const unread = items.filter((i) => !i.read_at).length;
  const markRead = async (ids?: string[]) => {
    await createClient().rpc("mark_notifications_read", { p_ids: ids ?? null });
    void load();
  };
  const when = (iso: string) => new Date(iso).toLocaleString(locale === "en" ? "en-GB" : "pt-PT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <div className="bell" ref={box}>
      <button type="button" className="bell-btn" aria-expanded={open} aria-label={t("notif.open", { n: unread })} data-testid="bell" onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0" />
        </svg>
        {unread > 0 && <span className="bell-n" data-testid="bell-count">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <div className="bell-pop" role="dialog" aria-label={t("notif.heading")}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <b>{t("notif.heading")}</b>
            {unread > 0 && <button type="button" className="btn ghost" onClick={() => markRead()}>{t("notif.markAll")}</button>}
          </div>
          {items.length === 0 && <p className="meta">{t("notif.none")}</p>}
          {items.map((i) => (
            <Link key={i.id} href={i.url ?? "#"} className={i.read_at ? "bell-item" : "bell-item new"} data-testid="bell-item"
              onClick={() => { setOpen(false); if (!i.read_at) void markRead([i.id]); }}>
              <span>{t(i.kind as `${string}.${string}`, i.params ?? {})}</span>
              <small>{when(i.created_at)}</small>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
