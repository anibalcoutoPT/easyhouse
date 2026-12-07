"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n-client";
import { markConversationRead, sendToFamily, sendToMediator } from "@/app/construir/casa-actions";

// Conversa família ↔ mediadora (V.casa_familia_mediadora e V.casa_mediador_caixa). As mensagens novas chegam
// por Supabase Realtime (LiveRefresh no layout volta a pedir a página). Abrir a conversa marca como lidas
// as mensagens do outro lado; com `familyId` é a mediadora a escrever a essa família.

export interface ChatLine { id: string; text: string; mine: boolean; who: string; when: string }

export function Chat({ lines, unread, familyId, placeholder, quickReplies = [], children }: {
  lines: ChatLine[];
  unread: number;
  familyId?: string;
  placeholder: string;
  quickReplies?: string[];
  children?: React.ReactNode;
}) {
  const t = useT();
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const lastId = lines.at(-1)?.id;

  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight });
  }, [lastId]);

  useEffect(() => {
    if (unread > 0) void markConversationRead(familyId).then(() => router.refresh());
  }, [unread, familyId, lastId, router]);

  const send = (value: string) => {
    const v = value.trim();
    if (!v) return;
    start(async () => {
      const res = familyId ? await sendToFamily(familyId, v) : await sendToMediator(v);
      if (!res.ok) return setError(t(res.error as `${string}.${string}`));
      setError("");
      setText("");
      router.refresh();
    });
  };

  return (
    <>
      <div className="chat" ref={box} role="log" aria-live="polite" data-testid="chat">
        {lines.length ? lines.map((m) => (
          <div key={m.id} className={`msg ${m.mine ? "me" : "med"}`}>
            {m.text}
            <small>{m.who} · {m.when}</small>
          </div>
        )) : <p className="meta">{t("build.chat.empty")}</p>}
      </div>
      {quickReplies.length > 0 && (
        <div className="chips">
          {quickReplies.map((q) => (
            <button key={q} className="chip" type="button" disabled={pending} onClick={() => send(q)}>{q}</button>
          ))}
        </div>
      )}
      <form className="row" style={{ marginTop: quickReplies.length ? 0 : 12 }} onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <input type="text" value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder}
          style={{ flex: "1 1 260px" }} aria-label={t("build.chat.messageAria")} maxLength={4000} />
        <button className="btn" type="submit" disabled={pending}>{t("build.chat.send")}</button>
        {children}
        <span className="err" role="alert">{error}</span>
      </form>
    </>
  );
}
