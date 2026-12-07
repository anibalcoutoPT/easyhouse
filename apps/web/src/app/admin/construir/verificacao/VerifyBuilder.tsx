"use client";
import { useState, useTransition } from "react";
import { BUILDER_VERIFY_CHECKLIST } from "@easyhouse/shared";
import { useT } from "@/lib/i18n-client";
import { useToast } from "@/components/ui/Toast";
import { rejectBuilder, verifyBuilder } from "@/app/admin/construir/actions";

// aprovarB / rejeitarB do protótipo: só publica com os quatro pontos confirmados.
export function VerifyBuilder({ id }: { id: string }) {
  const t = useT();
  const toast = useToast();
  const [checks, setChecks] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const approve = () => {
    if (!BUILDER_VERIFY_CHECKLIST.every((c) => checks.includes(c))) return setError(t("admin.build.verify.confirmAll"));
    start(async () => {
      const res = await verifyBuilder(id, checks);
      if (!res.ok) return setError(t(res.error as `${string}.${string}`));
      toast(t("admin.build.verify.toastApproved"));
    });
  };
  const reject = () =>
    start(async () => {
      const res = await rejectBuilder(id);
      if (!res.ok) return setError(t(res.error as `${string}.${string}`));
      toast(t("admin.build.verify.toastRejected"));
    });

  return (
    <>
      <div className="cl">
        {BUILDER_VERIFY_CHECKLIST.map((c) => (
          <label key={c}>
            <input type="checkbox" className="achk" checked={checks.includes(c)}
              onChange={(e) => setChecks((xs) => (e.target.checked ? [...xs, c] : xs.filter((x) => x !== c)))} />{" "}
            {t(`admin.build.verify.check.${c}`)}
          </label>
        ))}
      </div>
      <div className="row">
        <button className="btn eco" type="button" disabled={pending} onClick={approve}>{t("admin.build.verify.approve")}</button>
        <button className="btn ghost" type="button" disabled={pending} onClick={reject}>{t("admin.build.verify.reject")}</button>
        <span className="err" role="alert">{error}</span>
      </div>
    </>
  );
}
