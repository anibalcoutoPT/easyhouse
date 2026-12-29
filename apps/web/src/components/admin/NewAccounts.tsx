"use client";
import { useMemo, useState, useTransition } from "react";
import { ACCOUNT_CHECKLIST, AREA_ROLES, requiredDocs, type AccountRequestStatus, type Area, type Catalog, type RejectReason } from "@easyhouse/shared";
import { useLocale, useT } from "@/lib/i18n-client";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { Avatar } from "@/components/ui/Form";
import { decideAccount } from "@/app/admin/actions";
import type { AdminAccountRequest } from "@/lib/admin/data";
import { useCatalog } from "@/lib/catalog-client";

// V.casa_admin_registos / V.serv_admin_registos: números, filtros, cartão de cada pedido (dados, documentos,
// checklist RCHK, papel a atribuir, Aprovar | Pedir informação | Recusar), tabela das decididas e registo.
const FILTERS: AccountRequestStatus[] = ["pending", "info", "approved", "rejected"];
type T = ReturnType<typeof useT>;

function ddmmyyyy(iso: string | null, locale: string) {
  return iso ? new Date(iso).toLocaleDateString(locale === "en" ? "en-GB" : "pt-PT", { timeZone: "Europe/Lisbon" }) : "";
}

/** r.ex do protótipo: os campos que o tipo de conta preencheu no registo. */
function extraRows(r: AdminAccountRequest, t: T, cat: Catalog): [string, string][] {
  const d = r.data;
  const rows: [string, string | undefined][] = [
    [t("reg.f.company"), d.company],
    [t(r.requested_type === "builder" ? "reg.f.companyNif" : "reg.f.nif"), d.nif],
    [t("reg.f.profession"), d.profession ? cat.label("service_categories", d.profession) : undefined],
    [t("reg.f.years"), d.years],
    [t("admin.reg.activity"), d.activity && r.requested_type === "professional" ? t(d.activity === "yes" ? "admin.yes" : "admin.no") : undefined],
    [t("reg.f.licence"), d.licence],
    [t("reg.f.licenceClass"), d.licenceClass],
    [t("reg.f.order"), d.order],
    [t(r.requested_type === "family" ? "reg.f.municipalityBuild" : "reg.f.municipality"), d.municipality],
    [t("reg.f.land"), d.land ? t(`reg.land.${d.land}`) : undefined],
  ];
  return rows.filter((x): x is [string, string] => Boolean(x[1]));
}

export function NewAccounts({ area, requests }: { area: Area; requests: AdminAccountRequest[] }) {
  const t = useT();
  const cat = useCatalog();
  const locale = useLocale();
  const [filter, setFilter] = useState<AccountRequestStatus>("pending");
  const n = (s: AccountRequestStatus) => requests.filter((r) => r.status === s).length;
  const sel = requests.filter((r) => r.status === filter);
  const log = useMemo(
    () => requests.filter((r) => r.decided_at && r.status !== "pending")
      .sort((a, b) => (b.decided_at ?? "").localeCompare(a.decided_at ?? "")).slice(0, 6),
    [requests],
  );
  const roleLabel = (role: string) => t(`role.${area}.${role}`);

  return (
    <>
      <h1>{t("admin.reg.title")}</h1>
      <p className="sub">{t("admin.reg.sub")}</p>
      <div className="stats">
        {FILTERS.map((s) => (
          <div className="stat" key={s}><b>{n(s)}</b><span>{t(`admin.reg.stat.${s}`)}</span></div>
        ))}
      </div>
      <div className="chips" role="group" aria-label={t("admin.reg.statusGroup")}>
        {FILTERS.map((s) => (
          <button key={s} className="chip" type="button" aria-pressed={filter === s} onClick={() => setFilter(s)}>
            {t(`admin.reg.filter.${s}`)} ({n(s)})
          </button>
        ))}
      </div>

      {filter === "pending" || filter === "info" ? (
        sel.length ? sel.map((r) => <AccountCard key={r.id} r={r} area={area} />) : (
          <div className="panel"><p className="meta" style={{ margin: 0 }}>{t("admin.reg.empty")}</p></div>
        )
      ) : (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>{t("admin.col.name")}</th><th>{t("admin.reg.col.type")}</th><th>{t("admin.reg.col.decision")}</th>
                <th>{t("admin.reg.col.by")}</th><th>{t("admin.reg.col.date")}</th>
              </tr>
            </thead>
            <tbody>
              {sel.length ? sel.map((r) => (
                <tr key={r.id} data-testid="decided-account">
                  <td>{r.name}</td>
                  <td>{t(`reg.type.${r.requested_type}.title`)}</td>
                  <td>
                    {r.status === "approved" ? (
                      <><span className="bd ver">{t("admin.reg.approved")}</span>{r.granted_role && r.granted_role !== r.requested_role ? <span className="meta"> {roleLabel(r.granted_role)}</span> : null}</>
                    ) : (
                      <><span className="bd bad">{t("admin.reg.rejected")}</span> <span className="meta">{rejectText(r, cat)}</span></>
                    )}
                  </td>
                  <td>{r.decidedBy ?? (r.status === "approved" ? t("admin.reg.auto") : "")}</td>
                  <td>{ddmmyyyy(r.decided_at ?? r.created_at, locale)}</td>
                </tr>
              )) : <tr><td colSpan={5} className="meta">{t("admin.reg.noRows")}</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {log.length > 0 && (
        <div className="panel" style={{ marginTop: 16 }}>
          <h2>{t("admin.reg.log")}</h2>
          <div className="list">
            {log.map((r) => (
              <div className="item" key={r.id}>
                <span className="tx">
                  {r.status === "approved"
                    ? t("admin.reg.log.approved", { name: r.name, role: roleLabel(r.granted_role ?? r.requested_role), area: t(`area.${area}`) })
                    : r.status === "info" ? t("admin.reg.log.info", { name: r.name }) : t("admin.reg.log.rejected", { name: r.name })}
                </span>
                <span className="meta">{r.decidedBy ?? t("admin.reg.auto")}, {ddmmyyyy(r.decided_at, locale)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function rejectText(r: AdminAccountRequest, cat: Catalog) {
  const reason = r.reject_reason_key ? cat.label("account_reject_reasons", r.reject_reason_key) : "";
  return [reason, r.reject_reason].filter(Boolean).join(". ");
}

function AccountCard({ r, area }: { r: AdminAccountRequest; area: Area }) {
  const t = useT();
  const cat = useCatalog();
  const locale = useLocale();
  const toast = useToast();
  const [pending, start] = useTransition();
  const checklist = ACCOUNT_CHECKLIST[r.requested_type];
  const [checks, setChecks] = useState<string[]>([]);
  const [role, setRole] = useState(r.requested_role);
  const [error, setError] = useState("");
  const [modal, setModal] = useState<"info" | "reject" | null>(null);
  const [message, setMessage] = useState("");
  const [reason, setReason] = useState<RejectReason>(cat.keys("account_reject_reasons")[0] ?? "");
  const [note, setNote] = useState("");
  const missing = requiredDocs(cat, r.requested_type).filter((d) => !r.docs.some((x) => x.doc_type === d));
  const slaKey = `reg.type.${r.requested_type}.sla` as const;
  const ids = { title: `reg-${r.id}-t`, info: `reg-${r.id}-info`, reject: `reg-${r.id}-rej` };

  const run = (input: Parameters<typeof decideAccount>[0], ok: string, onOk?: () => void) =>
    start(async () => {
      setError("");
      const res = await decideAccount(input);
      if (!res.ok) return setError(t(res.error as `${string}.${string}`));
      onOk?.();
      toast(ok);
    });

  const approve = () => {
    if (!checklist.every((c) => checks.includes(c))) return setError(t("admin.err.checklist"));
    run({ decision: "approve", requestId: r.id, role, checks }, t("admin.reg.toast.approved", { name: r.name }));
  };
  const openInfo = () => {
    setMessage(missing.length
      ? t("admin.reg.info.missing", { docs: missing.map((d) => cat.label("document_types", d)).join(", ") })
      : t("admin.reg.info.default"));
    setError("");
    setModal("info");
  };

  return (
    <article className="panel reg" aria-labelledby={ids.title} data-testid="account-request" data-email={r.email}>
      <div className="rhead">
        <Avatar name={r.name} />
        <div className="tx">
          <h2 id={ids.title}>{r.name}</h2>
          <span className="meta">
            {t("admin.reg.asks")} <b>{t(`reg.type.${r.requested_type}.title`)}</b> · {t("admin.reg.sentOn", { date: ddmmyyyy(r.created_at, locale) })}
          </span>
        </div>
        <div className="badges">
          {r.status === "info" ? <span className="bd warn">{t("admin.reg.waitingUser")}</span> : <span className="bd">{t(slaKey)}</span>}
          {missing.length > 0 && <span className="bd bad">{t(missing.length === 1 ? "admin.reg.missing1" : "admin.reg.missingN", { n: missing.length })}</span>}
        </div>
      </div>
      <div className="rcols">
        <div>
          <h3>{t("admin.reg.data")}</h3>
          <table className="rkv">
            <tbody>
              <tr><th>{t("reg.f.email")}</th><td>{r.email}</td></tr>
              {r.phone && <tr><th>{t("reg.f.phone")}</th><td>{r.phone}</td></tr>}
              {r.district && <tr><th>{t("reg.f.district")}</th><td>{r.district}</td></tr>}
              {extraRows(r, t, cat).map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}
            </tbody>
          </table>
          <h3 style={{ marginTop: 14 }}>{t("admin.reg.documents")}</h3>
          {r.docs.length || missing.length ? (
            <div className="list">
              {r.docs.map((d) => (
                <div className="item" key={d.id}>
                  <span className="tx">{cat.label("document_types", d.doc_type)}<br /><span className="meta">{d.file_name}</span></span>
                  {d.url ? <a className="btn ghost" href={d.url} target="_blank" rel="noopener noreferrer">{t("admin.reg.open")}</a> : null}
                </div>
              ))}
              {missing.map((d) => (
                <div className="item" key={d}>
                  <span className="tx">{cat.label("document_types", d)}<br /><span className="meta">{t("status.missing")}</span></span>
                  <span className="bd bad">{t("status.missing")}</span>
                </div>
              ))}
            </div>
          ) : <p className="meta">{t("admin.reg.noDocs")}</p>}
          {r.status === "info" && r.admin_message && (
            <p className="meta" style={{ marginTop: 10 }}>{t("admin.reg.infoBy", { name: r.decidedBy ?? "", message: r.admin_message })}</p>
          )}
        </div>
        <div>
          <h3>{t("admin.reg.verification")}</h3>
          <div className="cl">
            {checklist.map((c) => (
              <label key={c}>
                <input type="checkbox" checked={checks.includes(c)}
                  onChange={(e) => setChecks((xs) => (e.target.checked ? [...xs, c] : xs.filter((x) => x !== c)))} />{" "}
                <span>{t(`reg.check.${c}`)}</span>
              </label>
            ))}
          </div>
          <label className="f">
            {t("admin.reg.roleToGrant")}
            <select value={role} onChange={(e) => setRole(e.target.value)}>
              {AREA_ROLES[area].map((x) => (
                <option key={x} value={x}>{t("admin.reg.roleIn", { role: t(`role.${area}.${x}`), area: t(`area.${area}`) })}</option>
              ))}
            </select>
          </label>
          <p className="err" role="alert">{modal ? "" : error}</p>
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn" type="button" disabled={pending} onClick={approve}>{t("admin.reg.approve")}</button>
            <button className="btn ghost" type="button" disabled={pending} onClick={openInfo}>{t("admin.reg.askInfo")}</button>
            <button className="btn ghost" type="button" disabled={pending} onClick={() => { setError(""); setModal("reject"); }}>{t("admin.reg.reject")}</button>
          </div>
        </div>
      </div>

      <Modal open={modal === "info"} onClose={() => setModal(null)} closeLabel={t("common.close")} labelledBy={ids.info}>
        <h1 id={ids.info}>{t("admin.reg.askInfo")}</h1>
        <p className="sub">{t("admin.reg.info.sub", { name: r.name })}</p>
        <label className="f">{t("admin.reg.message")}<textarea value={message} onChange={(e) => setMessage(e.target.value)} /></label>
        <p className="err" role="alert">{modal === "info" ? error : ""}</p>
        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn" type="button" disabled={pending}
            onClick={() => run({ decision: "info", requestId: r.id, message }, t("admin.reg.toast.info", { name: r.name }), () => setModal(null))}>
            {t("admin.reg.sendRequest")}
          </button>
        </div>
      </Modal>

      <Modal open={modal === "reject"} onClose={() => setModal(null)} closeLabel={t("common.close")} labelledBy={ids.reject}>
        <h1 id={ids.reject}>{t("admin.reg.rejectTitle")}</h1>
        <p className="sub">{t("admin.reg.reject.sub", { name: r.name })}</p>
        <label className="f">{t("admin.reg.reason")}
          <select value={reason} onChange={(e) => setReason(e.target.value as RejectReason)}>
            {cat.keys("account_reject_reasons").map((k) => <option key={k} value={k}>{cat.label("account_reject_reasons", k)}</option>)}
          </select>
        </label>
        <label className="f" style={{ marginTop: 10 }}>{t("admin.reg.note")}<textarea value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <p className="err" role="alert">{modal === "reject" ? error : ""}</p>
        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn" type="button" disabled={pending}
            onClick={() => run({ decision: "reject", requestId: r.id, reason, note }, t("admin.reg.toast.rejected", { name: r.name }), () => setModal(null))}>
            {t("admin.reg.rejectTitle")}
          </button>
        </div>
      </Modal>
    </article>
  );
}
