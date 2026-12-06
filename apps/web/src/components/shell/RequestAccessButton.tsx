"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/lib/i18n-client";
import { requestAreaAccess } from "@/app/acesso/actions";

export function RequestAccessButton({ area, reason, label, done }: {
  area: "build" | "services";
  reason: "access" | "mediator";
  label: string;
  done: string;
}) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await requestAreaAccess(area, reason);
          toast(r.ok ? done : t("noaccess.error"));
          if (r.ok) router.refresh();
        })
      }
    >
      {label}
    </Button>
  );
}
