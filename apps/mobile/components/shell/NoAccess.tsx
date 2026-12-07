import { useState } from "react";
import { useRouter, type Href } from "expo-router";
import { AREA_SLUG, roleIn, type Area } from "@easyhouse/shared";
import { supabase } from "@/lib/supabase";
import { useI18n } from "@/lib/i18n";
import { useMe } from "@/lib/session";
import { useLoad } from "@/lib/live";
import { Button, Empty, Note, Panel, Screen, T, useToast } from "@/components/ui";

// Porta de NoAccess da web (noAccess(u) do protótipo): cadeado, quem é e com que papéis, e o pedido de acesso.
// O RLS só deixa pedir para si próprio e numa área onde ainda não tem papel; o trigger escreve em audit_log.
export function NoAccess({ area }: { area: Area }) {
  const { t } = useI18n();
  const me = useMe();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const { data: alreadyRequested, reload } = useLoad(async () => {
    const { data } = await supabase.from("area_access_requests").select("id")
      .eq("user_id", me.userId ?? "").eq("area", area).eq("status", "pending").limit(1);
    return (data ?? []).length > 0;
  }, [area, me.userId]);

  const access = me.access!;
  const areaName = t(`area.${area}`);
  const roles = access.roles.map((r) => t("noaccess.roleIn", { role: t(`role.${r.area}.${r.role}`), area: t(`area.${r.area}`) }));
  const isClient = area === "build" && roleIn(access, "services") === "client";
  const other = access.roles[0]?.area;

  const request = async (reason: "access" | "mediator", done: string) => {
    setBusy(true);
    const { error } = await supabase.from("area_access_requests").insert({ user_id: me.userId, area, reason });
    setBusy(false);
    // 23505 = já existe um pedido em aberto: para a pessoa é o mesmo resultado.
    const ok = !error || error.code === "23505";
    toast(ok ? done : t("noaccess.error"));
    if (ok) reload();
  };

  return (
    <Screen>
      <Empty
        icon="lock"
        title={t("noaccess.title", { area: areaName })}
        body={roles.length ? t("noaccess.body", { name: me.name, roles: roles.join(t("noaccess.and")) }) : t("noaccess.bodyNone")}
      >
        {alreadyRequested ? (
          <Note>{t("noaccess.alreadyRequested")}</Note>
        ) : isClient ? (
          <Panel tint title={t("noaccess.wantBuild")}>
            <T>{t("noaccess.wantBuildBody")}</T>
            <Button label={t("noaccess.wantMediator")} busy={busy} onPress={() => request("mediator", t("noaccess.mediatorRequested"))} />
          </Panel>
        ) : (
          <Button label={t("noaccess.request")} busy={busy} onPress={() => request("access", t("noaccess.requested"))} />
        )}
        {other && (
          <Button variant="ghost" label={t("noaccess.back", { area: t(`area.${other}`) })} onPress={() => router.navigate(`/${AREA_SLUG[other]}` as Href)} />
        )}
      </Empty>
    </Screen>
  );
}
