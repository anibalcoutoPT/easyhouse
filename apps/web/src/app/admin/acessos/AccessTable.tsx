"use client";
import { useState, useTransition } from "react";
import { AREA_ROLES, type Area } from "@easyhouse/shared";
import { useLocale, useT } from "@/lib/i18n-client";
import { useToast } from "@/components/ui/Toast";
import { Avatar } from "@/components/ui/Form";
import { decideAccessRequest, impersonate, setAreaRole } from "@/app/admin/actions";
import type { AccessRequest, AdminUser } from "@/lib/admin/data";

// O Trabalho não se gere aqui: os papéis vêm dos perfis (procuro trabalho, perfil profissional).
type AdminArea = Exclude<Area, "work">;
const AREAS: AdminArea[] = ["build", "services"];

export function AccessTable({ users, meId, canImpersonate }: { users: AdminUser[]; meId: string; canImpersonate: boolean }) {
  const t = useT();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");

  const change = (u: AdminUser, area: AdminArea, role: string) =>
    start(async () => {
      setError("");
      const res = await setAreaRole(u.id, area, role);
      if (!res.ok) return setError(t(res.error as `${string}.${string}`));
      toast(role
        ? t("admin.acc.toast.role", { name: u.name, role: t(`role.${area}.${role}`), area: t(`area.${area}`) })
        : t("admin.acc.toast.removed", { name: u.name, area: t(`area.${area}`) }));
    });
  const enterAs = (u: AdminUser) =>
    start(async () => {
      const res = await impersonate(u.id);
      if (res && !res.ok) setError(t(res.error as `${string}.${string}`));
    });

  return (
    <>
      <p className="err" role="alert">{error}</p>
      <div className="scroll">
        <table className="acc">
          <thead>
            <tr>
              <th>{t("admin.acc.person")}</th><th>{t("area.build")}</th><th>{t("area.services")}</th>
              <th>{t("admin.acc.manages")}</th><th><span className="sr-only">{t("admin.acc.actions")}</span></th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const self = u.id === meId;
              return (
                <tr key={u.id} data-testid="access-row" data-email={u.email}>
                  <td>
                    <div className="row" style={{ flexWrap: "nowrap" }}>
                      <Avatar name={u.name || u.email} small />
                      <div><b>{u.name || u.email}</b><div className="meta">{u.email}</div></div>
                    </div>
                  </td>
                  {AREAS.map((area) => (
                    <td key={area}>
                      <select
                        aria-label={t("admin.acc.roleFor", { area: t(`area.${area}`), name: u.name || u.email })}
                        value={(area === "build" ? u.build_role : u.services_role) ?? ""}
                        disabled={self || pending}
                        onChange={(e) => change(u, area, e.target.value)}
                      >
                        <option value="">{t("admin.acc.noAccess")}</option>
                        {AREA_ROLES[area].map((r) => <option key={r} value={r}>{t(`role.${area}.${r}`)}</option>)}
                      </select>
                    </td>
                  ))}
                  <td>{u.is_superadmin ? <span className="bd ver">{t("admin.yes")}</span> : <span className="meta">{t("admin.no")}</span>}</td>
                  <td>
                    {self ? <span className="meta">{t("admin.acc.you")}</span> : canImpersonate ? (
                      <button className="btn ghost" type="button" disabled={pending} onClick={() => enterAs(u)}
                        aria-label={t("admin.acc.enterAsName", { name: u.name || u.email })}>
                        {t("admin.acc.enterAs")}
                      </button>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function AccessRequests({ requests }: { requests: AccessRequest[] }) {
  const t = useT();
  const locale = useLocale();
  return (
    <div className="panel">
      <h2>{t("admin.acc.requests", { n: requests.length })}</h2>
      <div className="list">
        {requests.map((r) => <AccessRequestRow key={r.id} r={r} locale={locale} />)}
      </div>
    </div>
  );
}

function AccessRequestRow({ r, locale }: { r: AccessRequest; locale: string }) {
  const t = useT();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [role, setRole] = useState<string>(r.area === "build" ? "family" : "client");
  const [error, setError] = useState("");
  const decide = (d: "approve" | "reject") =>
    start(async () => {
      setError("");
      const res = await decideAccessRequest(r.id, d, d === "approve" ? role : undefined);
      if (!res.ok) return setError(t(res.error as `${string}.${string}`));
      toast(d === "approve" ? t("admin.acc.toast.approved", { name: r.name }) : t("admin.acc.toast.rejected", { name: r.name }));
    });
  const date = new Date(r.created_at).toLocaleDateString(locale === "en" ? "en-GB" : "pt-PT", { timeZone: "Europe/Lisbon" });
  return (
    <div className="item" data-testid="access-request" data-email={r.email}>
      <div className="tx">
        <b>{r.name}</b> · {t(r.reason === "mediator" ? "admin.acc.wantsMediator" : "admin.acc.wantsArea", { area: t(`area.${r.area}`) })}
        <div className="meta">{r.email} · {date}</div>
        <span className="err" role="alert">{error}</span>
      </div>
      <div className="row">
        <select aria-label={t("admin.acc.roleFor", { area: t(`area.${r.area}`), name: r.name })} value={role} onChange={(e) => setRole(e.target.value)}>
          {AREA_ROLES[r.area].map((x) => <option key={x} value={x}>{t(`role.${r.area}.${x}`)}</option>)}
        </select>
        <button className="btn" type="button" disabled={pending} onClick={() => decide("approve")}>{t("admin.acc.approve")}</button>
        <button className="btn ghost" type="button" disabled={pending} onClick={() => decide("reject")}>{t("admin.acc.reject")}</button>
      </div>
    </div>
  );
}
