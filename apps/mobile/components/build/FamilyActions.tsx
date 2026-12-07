import { useEffect, useRef, useState, type ReactNode } from "react";
import { ScrollView, TextInput, View, type ScrollViewInstance } from "react-native";
import { SOS_CONTACT_BUSINESS_HOURS } from "@easyhouse/shared";
import { useI18n } from "@/lib/i18n";
import { useColors, FONT } from "@/lib/theme";
import { bookCall, markConversationRead, openSos, sendToFamily, sendToMediator, setTaskDone } from "@/lib/actions/build";
import { Sheet } from "@/components/Sheet";
import { Button, Check, Chip, Field, Note, Row, T, useToast } from "@/components/ui";

// Peças da família e da mediadora: conversa (Chat), Marcar chamada, SOS Obra e Próximos passos.
// Portas de Chat.tsx, HomeActions.tsx e SosButton.tsx da web.

export interface ChatLine { id: string; text: string; mine: boolean; who: string; when: string }

/** Conversa família ↔ mediadora. Mensagens novas chegam pelo tempo real; abrir marca como lidas. */
export function Chat({ lines, unread, familyId, placeholder, quickReplies = [], onChanged, children }: {
  lines: ChatLine[];
  unread: number;
  familyId?: string;
  placeholder: string;
  quickReplies?: string[];
  onChanged: () => void;
  children?: ReactNode;
}) {
  const { t } = useI18n();
  const c = useColors();
  const scroll = useRef<ScrollViewInstance>(null);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const lastId = lines.at(-1)?.id;

  useEffect(() => {
    if (unread > 0) void markConversationRead(familyId).then(onChanged);
  }, [unread, familyId, lastId]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = async (value: string) => {
    const v = value.trim();
    if (!v) return;
    setBusy(true);
    const res = familyId ? await sendToFamily(familyId, v) : await sendToMediator(v);
    setBusy(false);
    if (!res.ok) return setErr(t(res.error));
    setErr("");
    setText("");
    onChanged();
  };

  return (
    <View style={{ gap: 10 }}>
      <ScrollView
        ref={scroll}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
        style={{ maxHeight: 420, borderWidth: 1, borderColor: c.line, borderRadius: 12, backgroundColor: c.pan }}
        contentContainerStyle={{ padding: 12, gap: 8 }}
        nestedScrollEnabled
        accessibilityLiveRegion="polite"
      >
        {lines.length ? lines.map((m) => (
          <View key={m.id} style={{
            alignSelf: m.mine ? "flex-end" : "flex-start", maxWidth: "85%", borderRadius: 12, padding: 10,
            backgroundColor: m.mine ? c.acc : c.bg, borderWidth: m.mine ? 0 : 1, borderColor: c.line,
          }}>
            <T style={{ color: m.mine ? "#fff" : c.ink }}>{m.text}</T>
            <T size={11.5} style={{ color: m.mine ? "rgba(255,255,255,.8)" : c.mut }}>{m.who} · {m.when}</T>
          </View>
        )) : <Note>{t("build.chat.empty")}</Note>}
      </ScrollView>
      {quickReplies.length > 0 && (
        <Row gap={6}>{quickReplies.map((q) => <Chip key={q} label={q} onPress={() => send(q)} />)}</Row>
      )}
      <Row style={{ flexWrap: "nowrap" }}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={placeholder}
          placeholderTextColor={c.mut}
          accessibilityLabel={t("build.chat.messageAria")}
          maxLength={4000}
          multiline
          style={{ flex: 1, borderWidth: 1, borderColor: c.line2, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, minHeight: 44, color: c.ink, fontFamily: FONT.regular, fontSize: 15.5 }}
        />
        <Button label={t("build.chat.send")} busy={busy} onPress={() => send(text)} />
      </Row>
      {children}
      {err ? <T tone="bad">{err}</T> : null}
    </View>
  );
}

/** 4 vagas como no protótipo: amanhã 10:00 e 17:30, depois de amanhã 09:30, daqui a 4 dias 11:00 (sem domingos). */
function callSlots(now = new Date()): Date[] {
  const plan: [number, number, number][] = [[1, 10, 0], [1, 17, 30], [2, 9, 30], [4, 11, 0]];
  return plan.map(([days, h, m]) => {
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    if (d.getDay() === 0) d.setDate(d.getDate() + 1);
    d.setHours(h, m, 0, 0);
    return d;
  });
}

export function CallButton({ mediatorFirst, onDone }: { mediatorFirst: string; onDone?: () => void }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [slots] = useState(() => callSlots());
  const [slot, setSlot] = useState(0);
  const [subject, setSubject] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const fmt = (d: Date) => d.toLocaleString(locale === "en" ? "en-GB" : "pt-PT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

  return (
    <>
      <Button variant="ghost" label={t("build.home.bookCall")} onPress={() => setOpen(true)} />
      <Sheet open={open} onClose={() => setOpen(false)} title={t("build.call.title", { name: mediatorFirst })}>
        <T weight="semibold" size={14}>{t("build.call.when")}</T>
        <Row gap={6}>{slots.map((s, k) => <Chip key={s.toISOString()} label={fmt(s)} selected={slot === k} onPress={() => setSlot(k)} />)}</Row>
        <Field label={t("build.call.subject")} value={subject} onChangeText={setSubject} placeholder={t("build.call.subjectPh")} />
        {err ? <T tone="bad">{err}</T> : null}
        <Button label={t("build.call.book")} busy={busy} onPress={async () => {
          setBusy(true);
          const res = await bookCall(slots[slot]!, subject.trim() || t("build.call.generalSubject"));
          setBusy(false);
          if (!res.ok) return setErr(t(res.error));
          setOpen(false);
          toast(t("build.toast.callBooked", { name: mediatorFirst }));
          onDone?.();
        }} />
      </Sheet>
    </>
  );
}

/** SOS Obra: caso de apoio (contacto em 4 h úteis, mediação em 48 h) e alerta na carteira da mediadora. */
export function SosButton({ mediatorFirst, onDone }: { mediatorFirst: string; onDone?: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Button variant="bad" icon="alert" label={t("build.sos.button")} onPress={() => setOpen(true)} />
      <Sheet open={open} onClose={() => setOpen(false)} title={t("build.sos.button")}>
        <T tone="mut">{t("build.sos.sub", { name: mediatorFirst, h: SOS_CONTACT_BUSINESS_HOURS })}</T>
        <Field label={t("build.sos.what")} value={text} onChangeText={setText} placeholder={t("build.sos.placeholder")} multiline maxLength={4000} />
        {err ? <T tone="bad">{err}</T> : null}
        <Button label={t("build.sos.send")} busy={busy} onPress={async () => {
          if (!text.trim()) return setErr(t("build.err.sosEmpty"));
          setBusy(true);
          const res = await openSos(text);
          setBusy(false);
          if (!res.ok) return setErr(t(res.error));
          setOpen(false);
          setText("");
          toast(t("build.toast.sosSent", { name: mediatorFirst, ref: res.ref }));
          onDone?.();
        }} />
      </Sheet>
    </>
  );
}

/** Próximos passos: a família marca as suas tarefas como feitas (as da mediadora só se veem). */
export function TaskList({ tasks, mediatorFirst, onChanged }: {
  tasks: { id: string; title: string; owner: "family" | "mediator"; due: string; done: boolean }[];
  mediatorFirst: string;
  onChanged: () => void;
}) {
  const { t } = useI18n();
  const [err, setErr] = useState("");
  if (!tasks.length) return <Note>{t("build.home.noTasks")}</Note>;
  return (
    <View>
      {tasks.map((task) => {
        const meta = `${task.owner === "family" ? t("build.task.you") : t("build.task.mediator", { name: mediatorFirst })}${task.due ? ` · ${t("build.task.until", { date: task.due })}` : ""}`;
        return task.owner === "family" ? (
          <View key={task.id}>
            <Check label={task.title} checked={task.done} onChange={async (v) => {
              const res = await setTaskDone(task.id, v);
              setErr(res.ok ? "" : t(res.error));
              if (res.ok) onChanged();
            }} />
            <Note style={{ marginLeft: 30, marginTop: -4 }}>{meta}</Note>
          </View>
        ) : (
          <View key={task.id} style={{ paddingVertical: 6, paddingLeft: 30 }}>
            <T style={task.done ? { textDecorationLine: "line-through" } : undefined}>{task.title}</T>
            <Note>{meta}</Note>
          </View>
        );
      })}
      {err ? <T tone="bad">{err}</T> : null}
    </View>
  );
}
