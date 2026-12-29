import { useEffect, useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { Redirect } from "expo-router";
import {
  REGISTRATION_BUCKET, requiredDocs, SUPPORT_LINE, type AccountRequestStatus, type AccountType, type Area,
} from "@easyhouse/shared";
import { supabase } from "@/lib/supabase";
import { signOut } from "@/lib/push";
import { useI18n } from "@/lib/i18n";
import { useMe } from "@/lib/session";
import { landingHref } from "@/lib/tabs";
import { LiveProvider, useLoad } from "@/lib/live";
import { AreaProvider } from "@/lib/theme";
import { EXT, uploadFile, type PickedFile } from "@/lib/upload";
import { PlainFrame } from "@/components/shell/AreaShell";
import { RegTimeline } from "@/components/RegTimeline";
import { FilePick } from "@/components/FilePick";
import { Select } from "@/components/Select";
import {
  Badge, Button, Empty, H1, Item, List, Loading, Note, Panel, Screen, T, useToast,
} from "@/components/ui";
import { useCatalog } from "@/lib/catalog";

// Porta de /registo/estado da web (regStatus(u) do protótipo): quem tem a conta por validar vê só isto —
// linha temporal, documentos enviados e em falta (com envio do que falta), mensagem da equipa quando pediram
// mais informação, ou motivo da recusa com o contacto da linha de apoio. Atualiza ao puxar e ao voltar à app.

interface Req {
  id: string;
  requested_type: AccountType;
  area: Area;
  status: AccountRequestStatus;
  admin_message: string | null;
  reject_reason: string | null;
  reject_reason_key: string | null;
  created_at: string;
}
interface Doc { doc_type: string; file_name: string; uploaded_at: string }

/** Tempo real: quando a equipa decide (account_requests), o ecrã atualiza e, se aprovada, entra na área. */
export default function AccountStatusScreen() {
  const me = useMe();
  return (
    <LiveProvider channel={me.userId ? `estado-${me.userId}` : null} tables={["account_requests"]}>
      <AccountStatus />
    </LiveProvider>
  );
}

function AccountStatus() {
  const { t, locale } = useI18n();
  const me = useMe();

  const { data, loading, error, refresh, refreshing, reload } = useLoad(async () => {
    if (!me.userId) return null;
    const { data: req, error: e } = await supabase.from("account_requests")
      .select("id, requested_type, area, status, admin_message, reject_reason, reject_reason_key, created_at")
      .eq("user_id", me.userId).maybeSingle();
    if (e) throw e;
    if (!req) return { req: null, docs: [] as Doc[] };
    const { data: docs } = await supabase.from("account_documents").select("doc_type, file_name, uploaded_at")
      .eq("request_id", req.id).order("uploaded_at", { ascending: false });
    return { req: req as Req, docs: (docs ?? []) as Doc[] };
  }, [me.userId]);

  // Aprovada entretanto: volta a ler os papéis (o redirecionamento abaixo leva à área).
  const approved = data?.req?.status === "approved";
  useEffect(() => { if (approved) me.reload(); }, [approved]); // eslint-disable-line react-hooks/exhaustive-deps

  if (me.loading || (me.session && !me.access)) return <Loading />;
  if (!me.session || !me.access) return <Redirect href="/" />;
  // Conta já aprovada (tem papel): vai para o primeiro separador.
  if (me.access.roles.length > 0 || me.access.isSuperadmin) return <Redirect href={landingHref(me.access)} />;

  const onRefresh = () => { me.reload(); refresh(); };
  const req = data?.req ?? null;

  return (
    <AreaProvider value={req?.area ?? "build"}>
      <PlainFrame>
        <Screen onRefresh={onRefresh} refreshing={refreshing}>
          <Note tone="warn">{t("shell.pending")}</Note>
          {loading || error ? <Loading error={error} onRetry={reload} /> : !req ? (
            <Empty icon="lock" title={t("noaccess.bodyNone")} />
          ) : (
            <StatusBody req={req} docs={data!.docs} locale={locale} onChanged={() => { reload(); me.reload(); }} />
          )}
          <Button label={t("nav.logout")} icon="out" variant="ghost" onPress={() => void signOut()} />
        </Screen>
      </PlainFrame>
    </AreaProvider>
  );
}

function StatusBody({ req, docs, locale, onChanged }: { req: Req; docs: Doc[]; locale: string; onChanged: () => void }) {
  const { t } = useI18n();
  const cat = useCatalog();
  const sla = t(`reg.type.${req.requested_type}.sla`);
  const created = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" })
    .format(new Date(req.created_at));
  const latest = (type: string) => docs.find((d) => d.doc_type === type);
  const required = requiredDocs(cat, req.requested_type);
  const missing = required.filter((d) => !latest(d));
  const others = docs.filter((d) => d.doc_type === "other");
  const rows = [...required.map((d) => ({ d, doc: latest(d) })), ...others.map((doc) => ({ d: "other", doc }))];

  return (
    <>
      <H1>{t(`status.title.${req.status}`)}</H1>
      <T tone="mut">{t("status.sub", { type: t(`reg.type.${req.requested_type}.title`), area: t(`area.${req.area}`), sla })}</T>
      <RegTimeline status={req.status} created={created} sla={sla} />

      {req.status === "info" && (
        <Panel tint title={t("status.msgTitle")}>
          <T>{req.admin_message}</T>
          <UploadDoc req={req} label={t("status.sendDoc")} options={[...missing, "other"]} onDone={onChanged} />
        </Panel>
      )}

      {req.status === "rejected" && (
        <Panel tint title={t("status.reason")}>
          <T>{[req.reject_reason_key ? cat.label("account_reject_reasons", req.reject_reason_key) : "", req.reject_reason].filter(Boolean).join(". ")}</T>
          <Note>{t("status.reasonHelp", { phone: SUPPORT_LINE.phone, from: SUPPORT_LINE.fromHour, to: SUPPORT_LINE.toHour })}</Note>
          <Pressable onPress={() => Linking.openURL(`tel:${SUPPORT_LINE.phone.replace(/\s/g, "")}`)} accessibilityRole="link">
            <T weight="bold" size={20}>{SUPPORT_LINE.phone}</T>
          </Pressable>
        </Panel>
      )}

      <Panel title={t("status.docs")}>
        {rows.length ? (
          <List>
            {rows.map(({ d, doc }, i) => (
              <Item key={`${d}-${i}`} last={i === rows.length - 1}>
                <T weight="semibold">{cat.label("document_types", d)}</T>
                <Note>{doc ? doc.file_name : t("status.notSent")}</Note>
                <Badge kind={doc ? "ver" : "warn"} label={doc ? t("status.sent") : t("status.missing")} />
              </Item>
            ))}
          </List>
        ) : (
          <Note>{t("status.noDocs")}</Note>
        )}
        {req.status === "pending" && missing.length > 0 && (
          <UploadDoc req={req} label={t("status.sendMissing")} options={missing} onDone={onChanged} />
        )}
      </Panel>
      <Note>{t("reg.form.docsNote")}</Note>
    </>
  );
}

/** Envio de um documento (o que falta, ou o que a equipa pediu). Se a equipa pediu informação, volta a "em análise". */
function UploadDoc({ req, label, options, onDone }: { req: Req; label: string; options: string[]; onDone: () => void }) {
  const { t } = useI18n();
  const cat = useCatalog();
  const me = useMe();
  const toast = useToast();
  const [doc, setDoc] = useState(options[0] ?? "other");
  const [file, setFile] = useState<PickedFile | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async () => {
    if (!file || !me.userId) return;
    setBusy(true);
    const path = `${me.userId}/${req.id}/${doc}-${Date.now()}.${EXT[file.mimeType]}`;
    const upErr = await uploadFile(REGISTRATION_BUCKET, path, file);
    let ok = !upErr;
    if (ok) {
      const { error } = await supabase.from("account_documents")
        .insert({ request_id: req.id, user_id: me.userId, doc_type: doc, storage_path: path, file_name: file.name.slice(0, 200) });
      ok = !error;
    }
    if (ok && req.status === "info") {
      const { error } = await supabase.from("account_requests").update({ status: "pending" }).eq("id", req.id);
      ok = !error;
    }
    setBusy(false);
    toast(ok ? t("status.uploaded") : t(upErr === "file" ? "reg.err.file" : "status.error"));
    if (ok) {
      setFile(null);
      onDone();
    }
  };

  return (
    <View style={{ gap: 10, marginTop: 6 }}>
      {options.length > 1 && (
        <Select label={t("status.docType")} value={doc} options={options.map((d) => ({ value: d, label: cat.label("document_types", d) }))} onChange={setDoc} />
      )}
      <FilePick label={label} file={file} onChange={setFile} />
      <Button label={t("status.upload")} disabled={!file} busy={busy} onPress={send} style={{ alignSelf: "flex-start" }} />
    </View>
  );
}
