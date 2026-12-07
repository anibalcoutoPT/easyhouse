"use client";
import { useTransition } from "react";
import { useT } from "@/lib/i18n-client";
import { useToast } from "@/components/ui/Toast";
import { resolveComplaint } from "@/app/admin/actions";

export function ComplaintActions({ id }: { id: string }) {
  const t = useT();
  const toast = useToast();
  const [pending, start] = useTransition();
  const resolve = (resolution: "guarantee" | "refund") =>
    start(async () => {
      const res = await resolveComplaint(id, resolution);
      toast(res.ok ? t("admin.compl.toast") : t(res.error as `${string}.${string}`));
    });
  return (
    <div className="row">
      <button className="btn" type="button" disabled={pending} onClick={() => resolve("guarantee")}>{t("admin.compl.guarantee")}</button>
      <button className="btn ghost" type="button" disabled={pending} onClick={() => resolve("refund")}>{t("admin.compl.refund")}</button>
    </div>
  );
}
