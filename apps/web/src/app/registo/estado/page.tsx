import { redirect } from "next/navigation";
import { SUPPORT_LINE, requiredDocs } from "@easyhouse/shared";
import { getAccess, getMyAccountRequest } from "@/lib/access";
import { getLocale, getT } from "@/lib/i18n";
import { landingPath } from "@/lib/landing";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/shell/AppShell";
import { Panel } from "@/components/ui/Form";
import { List, ListItem } from "@/components/ui/List";
import { Badge } from "@/components/ui/Badge";
import { Note } from "@/components/ui/Note";
import { Timeline } from "../Timeline";
import { UploadDocForm } from "./UploadDocForm";
import { getCatalog } from "@/lib/catalog";

// Porta de regStatus(u): quem tem a conta por validar vê só isto — linha temporal, documentos
// enviados e em falta (com envio do que falta), mensagem da equipa ou motivo da recusa.
export default async function AccountStatusPage() {
  const me = await getAccess();
  if (!me) redirect("/login?next=/registo/estado");
  const req = await getMyAccountRequest();
  if (!req || req.status === "approved" || me.access.roles.length > 0) redirect(await landingPath());

  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const cat = await getCatalog();
  const supabase = await createClient();
  const { data: docs } = await supabase
    .from("account_documents")
    .select("doc_type, file_name, uploaded_at")
    .eq("request_id", req.id)
    .order("uploaded_at", { ascending: false });

  const sla = t(`reg.type.${req.requested_type}.sla`);
  const created = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" })
    .format(new Date(req.created_at));
  const latest = (type: string) => (docs ?? []).find((d) => d.doc_type === type);
  const required = requiredDocs(cat, req.requested_type);
  const missing = required.filter((d) => !latest(d));
  const others = (docs ?? []).filter((d) => d.doc_type === "other");
  const option = (d: string) => ({ value: d, label: cat.label("document_types", d) });

  return (
    <AppShell area={req.area}>
      <div className="regst">
        <h1>{t(`status.title.${req.status}`)}</h1>
        <p className="sub">
          {t("status.sub", { type: t(`reg.type.${req.requested_type}.title`), area: t(`area.${req.area}`), sla })}
        </p>
        <Timeline status={req.status} created={created} sla={sla} t={(k) => t(k)} />

        {req.status === "info" && (
          <Panel tint title={t("status.msgTitle")}>
            <p>{req.admin_message}</p>
            <UploadDocForm label={t("status.sendDoc")} options={[...missing, "other"].map(option)} />
          </Panel>
        )}

        {req.status === "rejected" && (
          <Panel tint title={t("status.reason")}>
            <p>{[req.reject_reason_key ? cat.label("account_reject_reasons", req.reject_reason_key) : "", req.reject_reason].filter(Boolean).join(". ")}</p>
            <p className="meta">
              {t("status.reasonHelp", { phone: SUPPORT_LINE.phone, from: SUPPORT_LINE.fromHour, to: SUPPORT_LINE.toHour })}
            </p>
          </Panel>
        )}

        <Panel title={t("status.docs")}>
          {required.length || others.length ? (
            <List>
              {[...required.map((d) => ({ d, doc: latest(d) })), ...others.map((doc) => ({ d: "other", doc }))].map(({ d, doc }, i) => (
                <ListItem key={`${d}-${i}`} title={cat.label("document_types", d)} meta={doc ? doc.file_name : t("status.notSent")}>
                  {doc ? <Badge tone="verified">{t("status.sent")}</Badge> : <Badge tone="warn">{t("status.missing")}</Badge>}
                </ListItem>
              ))}
            </List>
          ) : (
            <p className="meta">{t("status.noDocs")}</p>
          )}
          {req.status === "pending" && missing.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <UploadDocForm label={t("status.sendMissing")} options={missing.map(option)} />
            </div>
          )}
        </Panel>
        <Note>{t("reg.form.docsNote")}</Note>
      </div>
    </AppShell>
  );
}
