"use client";
import { useState, useTransition } from "react";
import { useLocale, useT } from "@/lib/i18n-client";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { bookCall, setTaskDone } from "@/app/construir/actions";

// Próximos passos (checkbox data-a="tarefa") e Marcar chamada (chamadaForm) do Início da família.

export function TaskList({ tasks, mediatorFirst }: {
  tasks: { id: string; title: string; owner: "family" | "mediator"; due: string; done: boolean }[];
  mediatorFirst: string;
}) {
  const t = useT();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  if (!tasks.length) return <p className="meta">{t("build.home.noTasks")}</p>;
  return (
    <div className="cl">
      {tasks.map((task) => (
        <label key={task.id} className={task.done ? "done" : ""}>
          <input
            type="checkbox"
            defaultChecked={task.done}
            disabled={task.owner !== "family" || pending}
            onChange={(e) => {
              const done = e.target.checked;
              start(async () => {
                const res = await setTaskDone(task.id, done);
                setError(res.ok ? "" : t(res.error as `${string}.${string}`));
              });
            }}
          />
          <span>
            <b>{task.title}</b>
            <br />
            <span className="meta">
              {task.owner === "family" ? t("build.task.you") : t("build.task.mediator", { name: mediatorFirst })}
              {task.due && ` · ${t("build.task.until", { date: task.due })}`}
            </span>
          </span>
        </label>
      ))}
      <span className="err" role="alert">{error}</span>
    </div>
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

export function CallButton({ mediatorFirst }: { mediatorFirst: string }) {
  const t = useT();
  const locale = useLocale();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [slots] = useState(() => callSlots());
  const [slot, setSlot] = useState(0);
  const [subject, setSubject] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const fmt = (d: Date) =>
    d.toLocaleString(locale === "en" ? "en-GB" : "pt-PT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

  return (
    <>
      <button className="btn ghost" type="button" onClick={() => setOpen(true)}>{t("build.home.bookCall")}</button>
      {open && (
        <Modal open onClose={() => setOpen(false)} closeLabel={t("common.close")} labelledBy="call-title">
          <h1 id="call-title">{t("build.call.title", { name: mediatorFirst })}</h1>
          <div className="slots" role="radiogroup" aria-label={t("build.call.when")} style={{ margin: "12px 0" }}>
            {slots.map((s, k) => (
              <label key={s.toISOString()} className="tog" style={{ border: "1px solid var(--line)", borderRadius: 10, padding: "4px 12px" }}>
                <input type="radio" name="call-slot" checked={slot === k} onChange={() => setSlot(k)} /> {fmt(s)}
              </label>
            ))}
          </div>
          <label className="f">
            {t("build.call.subject")}
            <input type="text" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder={t("build.call.subjectPh")} />
          </label>
          <div className="row" style={{ marginTop: 12 }}>
            <button
              className="btn"
              type="button"
              disabled={pending}
              onClick={() => start(async () => {
                const res = await bookCall({ startsAt: slots[slot]!.toISOString(), subject: subject.trim() || t("build.call.generalSubject") });
                if (!res.ok) return setError(t(res.error as `${string}.${string}`));
                setOpen(false);
                toast(t("build.toast.callBooked", { name: mediatorFirst }));
              })}
            >
              {t("build.call.book")}
            </button>
            <span className="err" role="alert">{error}</span>
          </div>
        </Modal>
      )}
    </>
  );
}
