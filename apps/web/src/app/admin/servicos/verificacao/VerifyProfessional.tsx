"use client";
import { useState, useTransition } from "react";
import { PRO_VERIFY_CHECKLIST } from "@easyhouse/shared";
import { useT } from "@/lib/i18n-client";
import { useToast } from "@/components/ui/Toast";
import { verifyProfessional } from "@/app/admin/actions";

// Checklist e Aprovar (aprovarP do protótipo): só aprova com todos os pontos confirmados.
export function VerifyProfessional({ id, name }: { id: string; name: string }) {
  const t = useT();
  const toast = useToast();
  const [checks, setChecks] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const approve = () => {
    if (!PRO_VERIFY_CHECKLIST.every((c) => checks.includes(c))) return setError(t("admin.verify.confirmAll"));
    start(async () => {
      const res = await verifyProfessional(id, checks);
      if (!res.ok) return setError(t(res.error as `${string}.${string}`));
      toast(t("admin.verify.toast", { name }));
    });
  };
  return (
    <>
      <div className="cl">
        {PRO_VERIFY_CHECKLIST.map((c) => (
          <label key={c}>
            <input type="checkbox" checked={checks.includes(c)}
              onChange={(e) => setChecks((xs) => (e.target.checked ? [...xs, c] : xs.filter((x) => x !== c)))} />{" "}
            {t(`admin.verify.check.${c}`)}
          </label>
        ))}
      </div>
      <div className="row">
        <button className="btn eco" type="button" disabled={pending} onClick={approve}>{t("admin.verify.approve")}</button>
        <span className="err" role="alert">{error}</span>
      </div>
    </>
  );
}
