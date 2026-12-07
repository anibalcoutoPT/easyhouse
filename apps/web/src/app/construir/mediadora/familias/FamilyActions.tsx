"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n-client";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { advanceStage, clearAlert, createTask } from "@/app/construir/casa-actions";

// Botões de cada família na carteira: Nova tarefa (tarefaForm), Avançar fase, Mensagens, Marcar alerta tratado.
export function FamilyActions({ family }: { family: { id: string; name: string; stage: number; unread: number; hasAlert: boolean } }) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [owner, setOwner] = useState<"family" | "mediator">("family");
  const [due, setDue] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, ok: string) => start(async () => {
    const res = await fn();
    if (!res.ok) return setError(t((res.error ?? "build.err.generic") as `${string}.${string}`));
    setError("");
    toast(ok);
    router.refresh();
  });

  return (
    <div className="row">
      <button className="btn" type="button" onClick={() => { setError(""); setOpen(true); }}>{t("build.med.newTask")}</button>
      <button className="btn ghost" type="button" disabled={pending || family.stage >= 5}
        onClick={() => run(() => advanceStage(family.id), t("build.toast.phaseAdvanced", { name: family.name }))}>
        {t("build.med.advance")}
      </button>
      <Link className="btn ghost" href={`/construir/mediadora/mensagens?f=${family.id}`}>
        {family.unread ? t("build.med.messagesUnread", { n: family.unread }) : t("build.med.messages")}
      </Link>
      {family.hasAlert && (
        <button className="btn ghost" type="button" disabled={pending}
          onClick={() => run(() => clearAlert(family.id), t("build.toast.alertCleared"))}>
          {t("build.med.clearAlert")}
        </button>
      )}
      {!open && <span className="err" role="alert">{error}</span>}
      {open && (
        <Modal open onClose={() => setOpen(false)} closeLabel={t("common.close")} labelledBy={`task-${family.id}`}>
          <h1 id={`task-${family.id}`}>{t("build.task.newFor", { name: family.name })}</h1>
          <label className="f">
            {t("build.task.title")}
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("build.task.placeholder")} maxLength={200} />
          </label>
          <div className="row" style={{ marginTop: 10, alignItems: "end" }}>
            <label className="f">
              {t("build.task.who")}
              <select value={owner} onChange={(e) => setOwner(e.target.value as "family" | "mediator")}>
                <option value="family">{t("build.task.whoFamily")}</option>
                <option value="mediator">{t("build.task.whoMe")}</option>
              </select>
            </label>
            <label className="f">
              {t("build.task.due")}
              <input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
            </label>
            <button className="btn" type="button" disabled={pending} onClick={() => start(async () => {
              const res = await createTask({ familyId: family.id, title, owner, due });
              if (!res.ok) return setError(t(res.error as `${string}.${string}`));
              setOpen(false);
              setTitle("");
              setDue("");
              toast(t("build.toast.taskAdded", { name: family.name }));
              router.refresh();
            })}>{t("build.task.add")}</button>
          </div>
          <span className="err" role="alert">{error}</span>
        </Modal>
      )}
    </div>
  );
}
