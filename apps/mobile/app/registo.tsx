import { useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import {
  ACCOUNT_TYPES, ACCOUNT_TYPE_INFO, LAND_OPTIONS, LICENCE_CLASSES, requiredDocs,
  REGISTRATION_BUCKET, validateRegistration, type AccountType, type RegErrorCode,
} from "@easyhouse/shared";
import { supabase } from "@/lib/supabase";
import { useI18n } from "@/lib/i18n";
import { useColors } from "@/lib/theme";
import { EXT, uploadFile, type PickedFile } from "@/lib/upload";
import { PlainFrame } from "@/components/shell/AreaShell";
import { HouseSvg, HOUSE_STAGES } from "@/components/drawings/HouseSvg";
import { Icon } from "@/components/Icon";
import { Select } from "@/components/Select";
import { FilePick } from "@/components/FilePick";
import { RegTimeline } from "@/components/RegTimeline";
import { Badge, Button, Check, Field, H1, H2, Note, Panel, Row, Screen, T, Track } from "@/components/ui";
import { useCatalog } from "@/lib/catalog";

// Porta de RegisterFlow da web (regHTML() do protótipo, doc 08 §2): 1) tipo de conta, 2) dados e documentos,
// 3) pedido enviado. Sem chave de serviço: os dados seguem nos metadados do signUp e o trigger
// handle_new_user cria o pedido (e o papel de Cliente/Família) na mesma transação
// (supabase/migrations/20261211100000_mobile_register.sql). Os documentos vão depois, com a sessão do próprio.

type Sent = { name: string; type: AccountType; confirmEmail: boolean; failedDocs: number };

export default function Register() {
  const { t } = useI18n();
  const cat = useCatalog();
  const router = useRouter();
  const [type, setType] = useState<AccountType | null>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [sent, setSent] = useState<Sent | null>(null);

  const steps = [t("reg.step.type"), t("reg.step.data"), t("reg.step.review")];

  return (
    <PlainFrame>
      <Screen>
        <H1>{t("reg.left.title")}</H1>
        <Note>{t("reg.left.body")}</Note>
        <Track steps={steps} current={step - 1} />

        {step === 1 && (
          <>
            <H2>{t("reg.choose.title")}</H2>
            <Note>{t("reg.choose.body")}</Note>
            {ACCOUNT_TYPES.map((k) => (
              <TypeCard key={k} type={k} selected={type === k} onPress={() => { setType(k); setStep(2); }} />
            ))}
            <Note>{t("reg.choose.invite")}</Note>
            <Button variant="ghost" label={t("reg.haveAccount")} onPress={() => router.replace("/")} />
          </>
        )}

        {step === 2 && type && (
          <>
            <Button variant="ghost" small icon="back" label={t("reg.changeType")} onPress={() => setStep(1)} style={{ alignSelf: "flex-start" }} />
            <H2>{t(`reg.type.${type}.title`)}</H2>
            <Note>{t(`reg.type.${type}.sla`)}</Note>
            <RegisterForm
              type={type}
              onCancel={() => router.replace("/")}
              onSent={(s) => {
                // Cliente e Família com sessão: já têm o papel, entram logo (o login leva ao primeiro separador).
                if (ACCOUNT_TYPE_INFO[s.type].auto && !s.confirmEmail) {
                  router.replace("/");
                  return;
                }
                setSent(s);
                setStep(3);
              }}
            />
          </>
        )}

        {step === 3 && sent && (
          <>
            <H2>{t("reg.sent.title")}</H2>
            <T tone="mut">
              {sent.confirmEmail ? t("reg.confirmEmail") : t("reg.sent.body", { name: sent.name, sla: t(`reg.type.${sent.type}.sla`) })}
            </T>
            {sent.failedDocs > 0 && <T tone="warn">{t("mobile.reg.docsFailed", { n: sent.failedDocs })}</T>}
            {sent.confirmEmail && requiredDocs(cat, sent.type).length > 0 && <T tone="warn">{t("mobile.reg.docsLater")}</T>}
            <RegTimeline status="pending" created={new Date().toLocaleDateString()} sla={t(`reg.type.${sent.type}.sla`)} />
            <Panel tint title={t("reg.sent.nextTitle")}>
              <Note>{t("reg.sent.nextBody")}</Note>
            </Panel>
            <Row>
              {!sent.confirmEmail && <Button label={t("reg.sent.enter")} onPress={() => router.replace("/estado")} />}
              <Button variant="ghost" label={t("reg.sent.home")} onPress={() => router.replace("/")} />
            </Row>
          </>
        )}

        <View style={{ marginTop: 8 }}>
          <HouseSvg done={HOUSE_STAGES} label={t("house.aria", { done: HOUSE_STAGES })} maxWidth={320} />
        </View>
      </Screen>
    </PlainFrame>
  );
}

function TypeCard({ type, selected, onPress }: { type: AccountType; selected: boolean; onPress: () => void }) {
  const c = useColors();
  const { t } = useI18n();
  const info = ACCOUNT_TYPE_INFO[type];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [{
        flexDirection: "row", gap: 12, borderWidth: 1, borderRadius: 12, padding: 14,
        borderColor: selected ? c.acc : c.line, backgroundColor: selected || pressed ? c.acct : c.bg,
      }]}
    >
      <View style={{ width: 40, height: 40, borderRadius: 8, backgroundColor: c.pan, alignItems: "center", justifyContent: "center" }}>
        <Icon name={info.icon} color={c.acc2} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T weight="bold">{t(`reg.type.${type}.title`)}</T>
        <T size={13.5} tone="mut">{t(`reg.type.${type}.desc`)}</T>
        <Badge kind={info.auto ? "eco" : "warn"} label={t(`reg.type.${type}.sla`)} />
      </View>
    </Pressable>
  );
}

/** Caminho do documento no Storage: <utilizador>/<pedido>/<tipo>-<instante>.<ext>. */
function docPath(userId: string, requestId: string, doc: string, ext: string | undefined) {
  return `${userId}/${requestId}/${doc}-${Date.now()}.${ext}`;
}

function RegisterForm({ type, onSent, onCancel }: { type: AccountType; onSent: (s: Sent) => void; onCancel: () => void }) {
  const { t } = useI18n();
  const cat = useCatalog();
  const [f, setF] = useState<Record<string, string>>({ activity: "yes", profession: cat.keys("service_categories")[0] ?? "", licenceClass: LICENCE_CLASSES[0], land: LAND_OPTIONS[0] });
  const [terms, setTerms] = useState(false);
  const [docs, setDocs] = useState<Record<string, PickedFile | null>>({});
  const [error, setError] = useState<RegErrorCode | "exists" | "server" | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const isHome = type === "client" || type === "family";
  const required = requiredDocs(cat, type);

  const submit = async () => {
    const v = validateRegistration({
      type, name: f.name ?? "", email: f.email ?? "", phone: f.phone ?? "", district: f.district ?? "",
      password: f.password ?? "", terms, extra: f,
    }, cat.districts());
    if (!v.ok) return setError(v.error);
    setError(null);
    setBusy(true);
    const d = v.data;
    const { data: auth, error: authError } = await supabase.auth.signUp({
      email: d.email,
      password: d.password,
      options: {
        data: {
          name: d.name,
          registration: { type: d.type, phone: d.phone, district: d.district, terms: true, extra: d.extra },
        },
      },
    });
    if (authError || !auth.user) {
      setBusy(false);
      const exists = authError?.code === "user_already_exists" || /already registered/i.test(authError?.message ?? "");
      const code = /reg\.err\.(\w+)/.exec(authError?.message ?? "")?.[1] as RegErrorCode | undefined;
      return setError(exists ? "exists" : code ?? "server");
    }
    // Com confirmação de email ligada, um email repetido devolve um utilizador sem identidades.
    if (auth.user.identities && auth.user.identities.length === 0) {
      setBusy(false);
      return setError("exists");
    }

    // Documentos: só com sessão (sem confirmação de email). Os que falharem ficam para o ecrã de estado.
    let failed = 0;
    const chosen = required.map((doc) => ({ doc, file: docs[doc] })).filter((x): x is { doc: string; file: PickedFile } => Boolean(x.file));
    if (auth.session && chosen.length) {
      const { data: req } = await supabase.from("account_requests").select("id").eq("user_id", auth.user.id).maybeSingle();
      for (const { doc, file } of chosen) {
        if (!req) { failed++; continue; }
        const path = docPath(auth.user.id, req.id, doc, EXT[file.mimeType]);
        const upErr = await uploadFile(REGISTRATION_BUCKET, path, file);
        const ins = upErr ? null : await supabase.from("account_documents")
          .insert({ request_id: req.id, user_id: auth.user.id, doc_type: doc, storage_path: path, file_name: file.name.slice(0, 200) });
        if (upErr || ins?.error) failed++;
      }
    }
    setBusy(false);
    onSent({ name: d.name, type: d.type, confirmEmail: !auth.session, failedDocs: failed });
  };

  const err = (code: RegErrorCode) => (error === code ? t(`reg.err.${code}`) : null);

  return (
    <View style={{ gap: 12 }}>
      <Panel title={t("reg.form.you")}>
        <Field label={type === "builder" ? t("reg.f.nameResp") : t("reg.f.name")} value={f.name} onChangeText={set("name")} autoComplete="name" error={err("name")} />
        <Field label={t("reg.f.email")} value={f.email} onChangeText={set("email")} autoComplete="email" keyboardType="email-address" autoCapitalize="none" error={err("email")} />
        <Field label={t("reg.f.phone")} value={f.phone} onChangeText={set("phone")} autoComplete="tel" keyboardType="phone-pad" error={err("phone")} />
        <Select label={t("reg.f.district")} value={f.district ?? ""} options={cat.districts().map((d) => ({ value: d, label: d }))} onChange={set("district")} error={err("district")} />
        <Field label={t("reg.f.password")} value={f.password} onChangeText={set("password")} secureTextEntry autoComplete="new-password" error={err("password")} />
      </Panel>

      <Panel title={isHome ? t("reg.form.home") : t("reg.form.activity")}>
        {type === "professional" && (
          <>
            <Select label={t("reg.f.profession")} value={f.profession ?? ""} options={cat.keys("service_categories").map((p) => ({ value: p, label: cat.label("service_categories", p) }))} onChange={set("profession")} />
            <Field label={t("reg.f.nif")} value={f.nif} onChangeText={set("nif")} keyboardType="number-pad" />
            <Field label={t("reg.f.years")} value={f.years} onChangeText={set("years")} keyboardType="number-pad" />
            <Check label={t("reg.f.activity")} checked={f.activity === "yes"} onChange={(v) => set("activity")(v ? "yes" : "no")} />
          </>
        )}
        {type === "builder" && (
          <>
            <Field label={t("reg.f.company")} value={f.company} onChangeText={set("company")} autoComplete="organization" />
            <Field label={t("reg.f.companyNif")} value={f.nif} onChangeText={set("nif")} keyboardType="number-pad" />
            <Field label={t("reg.f.licence")} value={f.licence} onChangeText={set("licence")} error={err("licence")} />
            <Select label={t("reg.f.licenceClass")} value={f.licenceClass ?? ""} options={LICENCE_CLASSES.map((c) => ({ value: c, label: c }))} onChange={set("licenceClass")} />
          </>
        )}
        {type === "inspector" && (
          <>
            <Field label={t("reg.f.order")} value={f.order} onChangeText={set("order")} />
            <Field label={t("reg.f.nif")} value={f.nif} onChangeText={set("nif")} keyboardType="number-pad" />
          </>
        )}
        {type === "family" && (
          <>
            <Field label={t("reg.f.municipalityBuild")} value={f.municipality} onChangeText={set("municipality")} />
            <Select label={t("reg.f.land")} value={f.land ?? ""} options={LAND_OPTIONS.map((o) => ({ value: o, label: t(`reg.land.${o}`) }))} onChange={set("land")} />
          </>
        )}
        {type === "client" && <Field label={t("reg.f.municipality")} value={f.municipality} onChangeText={set("municipality")} />}
      </Panel>

      {required.length > 0 && (
        <Panel title={t("reg.form.docs")}>
          <Note>{t("reg.form.docsNote")}</Note>
          {required.map((d) => (
            <FilePick key={d} label={cat.label("document_types", d)} file={docs[d] ?? null} onChange={(file) => setDocs((x) => ({ ...x, [d]: file }))} />
          ))}
        </Panel>
      )}

      <Check label={t("reg.f.terms")} checked={terms} onChange={setTerms} />
      {error && !["name", "email", "phone", "district", "password", "licence"].includes(error) && (
        <T tone="bad" style={{ fontWeight: "600" }}>{t(`reg.err.${error}`)}</T>
      )}
      <Row>
        <Button
          busy={busy}
          label={busy ? t("reg.submitting") : ACCOUNT_TYPE_INFO[type].auto ? t("reg.submit.auto") : t("reg.submit.review")}
          onPress={submit}
        />
        <Button variant="ghost" label={t("common.cancel")} onPress={onCancel} />
      </Row>
    </View>
  );
}
