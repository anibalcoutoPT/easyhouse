import Link from "next/link";
import { AREA_SLUG, roleIn, type Area } from "@easyhouse/shared";
import { getAccess } from "@/lib/access";
import { getT } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Form";
import { Note } from "@/components/ui/Note";
import { RequestAccessButton } from "./RequestAccessButton";

// Porta de noAccess(u) do protótipo: cadeado, quem é e com que papéis, e o pedido de acesso.
// Cliente de Serviços que abre Construir vê "Quer construir casa?" → "Quero uma mediadora".
export async function NoAccess({ area }: { area: Exclude<Area, "work"> }) {
  const me = await getAccess();
  if (!me) return null;
  const t = await getT();
  const supabase = await createClient();
  const { data: open } = await supabase
    .from("area_access_requests")
    .select("id")
    .eq("user_id", me.userId)
    .eq("area", area)
    .eq("status", "pending")
    .limit(1);
  const alreadyRequested = (open ?? []).length > 0;

  const areaName = t(`area.${area}`);
  const roles = me.access.roles.map((r) => t("noaccess.roleIn", { role: t(`role.${r.area}.${r.role}`), area: t(`area.${r.area}`) }));
  const isClient = area === "build" && roleIn(me.access, "services") === "client";
  const other = me.access.roles[0]?.area;

  return (
    <EmptyState
      title={t("noaccess.title", { area: areaName })}
      body={roles.length ? t("noaccess.body", { name: me.name, roles: roles.join(t("noaccess.and")) }) : t("noaccess.bodyNone")}
    >
      {alreadyRequested ? (
        <Note>{t("noaccess.alreadyRequested")}</Note>
      ) : isClient ? (
        <Panel tint title={t("noaccess.wantBuild")}>
          <p>{t("noaccess.wantBuildBody")}</p>
          <RequestAccessButton area={area} reason="mediator" label={t("noaccess.wantMediator")} done={t("noaccess.mediatorRequested")} />
        </Panel>
      ) : (
        <RequestAccessButton area={area} reason="access" label={t("noaccess.request")} done={t("noaccess.requested")} />
      )}
      {other && (
        <p style={{ marginTop: 14 }}>
          <Link href={`/${AREA_SLUG[other]}`}>{t("noaccess.back", { area: t(`area.${other}`) })}</Link>
        </p>
      )}
    </EmptyState>
  );
}
