"use client";
import { useState, useTransition } from "react";
import { useT } from "@/lib/i18n-client";
import { useToast } from "@/components/ui/Toast";
import { Field, Toggle } from "@/components/ui/Form";
import { cleanupFiles, handleReport, reviewOffer, setWorkSetting, verifyBusiness, type ActionResult } from "./actions";

function useRun() {
  const t = useT();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const run = (fn: () => Promise<ActionResult>, ok: string) =>
    start(async () => {
      setError("");
      const r = await fn();
      if (!r.ok) return setError(t(r.error as `${string}.${string}`));
      toast(ok);
    });
  return { t, pending, error, run };
}

/** Checklist (NIF/NIPC confere, habilitação IMPIC válida e adequada, apólice válida) + nota + Verificar/Rejeitar/Suspender. */
export function VerifyBusiness({ id, allowVerify = true }: { id: string; allowVerify?: boolean }) {
  const { t, pending, error, run } = useRun();
  const [c, setC] = useState({ nif: false, impic: false, insurance: false });
  const [note, setNote] = useState("");
  return (
    <div data-testid="verify-business">
      {allowVerify && (
        <fieldset className="wfs">
          <legend>{t("work.admin.checklist")}</legend>
          <Toggle label={t("work.admin.check.nif")} checked={c.nif} onChange={(e) => setC({ ...c, nif: e.target.checked })} />
          <Toggle label={t("work.admin.check.impic")} checked={c.impic} onChange={(e) => setC({ ...c, impic: e.target.checked })} />
          <Toggle label={t("work.admin.check.insurance")} checked={c.insurance} onChange={(e) => setC({ ...c, insurance: e.target.checked })} />
        </fieldset>
      )}
      <Field label={t("work.admin.note")}><textarea value={note} maxLength={1000} rows={2} onChange={(e) => setNote(e.target.value)} /></Field>
      <div className="row">
        {allowVerify && <button className="btn" type="button" disabled={pending || !(c.nif && c.impic && c.insurance)}
          onClick={() => run(() => verifyBusiness(id, "verify", note, c), t("work.admin.verified"))}>{t("work.admin.verify")}</button>}
        <button className="btn ghost" type="button" disabled={pending || !note.trim()}
          onClick={() => run(() => verifyBusiness(id, "reject", note, c), t("work.admin.rejected"))}>{t("work.admin.reject")}</button>
        <button className="btn ghost" type="button" disabled={pending || !note.trim()}
          onClick={() => run(() => verifyBusiness(id, "suspend", note, c), t("work.admin.suspended"))}>{t("work.admin.suspend")}</button>
        <span className="err" role="alert">{error}</span>
      </div>
    </div>
  );
}

export function ReviewOfferButtons({ id }: { id: string }) {
  const { t, pending, error, run } = useRun();
  const [reason, setReason] = useState("");
  return (
    <div>
      <Field label={t("work.admin.reason")}><input value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} /></Field>
      <div className="row">
        <button className="btn" type="button" disabled={pending} onClick={() => run(() => reviewOffer(id, true, reason), t("work.admin.offerPublished"))}>{t("work.admin.publish")}</button>
        <button className="btn ghost" type="button" disabled={pending || !reason.trim()} onClick={() => run(() => reviewOffer(id, false, reason), t("work.admin.offerRejected"))}>{t("work.admin.rejectOffer")}</button>
        <span className="err" role="alert">{error}</span>
      </div>
    </div>
  );
}

export function ReportButtons({ id }: { id: string }) {
  const { t, pending, error, run } = useRun();
  return (
    <div className="row">
      <button className="btn" type="button" disabled={pending} onClick={() => run(() => handleReport(id, true), t("work.admin.reportUpheld"))}>{t("work.admin.uphold")}</button>
      <button className="btn ghost" type="button" disabled={pending} onClick={() => run(() => handleReport(id, false), t("work.admin.reportDismissed"))}>{t("work.admin.dismiss")}</button>
      <span className="err" role="alert">{error}</span>
    </div>
  );
}

export function SettingForm({ settingKey, label, value, unit }: { settingKey: "min_wage_monthly_cents" | "verification_months"; label: string; value: number | null; unit: "eur" | "months" }) {
  const { t, pending, error, run } = useRun();
  const [v, setV] = useState(value == null ? "" : unit === "eur" ? String(value / 100) : String(value));
  const [reason, setReason] = useState("");
  const parsed = unit === "eur" ? Math.round(Number(v.replace(",", ".")) * 100) : Number(v);
  return (
    <div className="panel" data-testid={`setting-${settingKey}`}>
      <Field label={label}><input inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} /></Field>
      <Field label={t("work.admin.reason")}><input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} /></Field>
      <div className="row">
        <button className="btn" type="button" disabled={pending || !reason.trim() || !Number.isFinite(parsed) || parsed <= 0}
          onClick={() => run(() => setWorkSetting(settingKey, parsed, reason), t("work.admin.settingSaved"))}>{t("work.admin.saveSetting")}</button>
        <span className="err" role="alert">{error}</span>
      </div>
      <p className="meta">{t("work.admin.settingNewOnly")}</p>
    </div>
  );
}

export function CleanupButton({ count }: { count: number }) {
  const { t, pending, error, run } = useRun();
  if (!count) return null;
  return (
    <div className="row">
      <button className="btn ghost" type="button" disabled={pending} onClick={() => run(cleanupFiles, t("work.admin.cleaned"))}>{t("work.admin.cleanup", { n: count })}</button>
      <span className="err" role="alert">{error}</span>
    </div>
  );
}
