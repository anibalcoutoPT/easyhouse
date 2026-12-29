"use client";
import { useMemo, useRef, useState, useTransition } from "react";
import { OFFICIAL_LINKS } from "@easyhouse/shared";
import { useT } from "@/lib/i18n-client";
import { Button } from "@/components/ui/Button";
import { Field, Panel } from "@/components/ui/Form";
import { useToast } from "@/components/ui/Toast";
import type { BusinessProfile } from "@/lib/work/data";
import { saveBusinessProfile, uploadInsurance } from "@/app/trabalho/recrutar/actions";

// Perfil profissional (empresa ou por conta própria): dados legais, IMPIC, seguro de acidentes de trabalho (apólice
// num bucket privado) e sede. A verificação é feita pela EasyHouse; mudar dados-chave volta a "Em verificação".
export function BusinessForm({ profile, fixedKind, districts, municipalities, next, verificationMonths }: {
  profile: BusinessProfile | null;
  fixedKind?: "company" | "self_employed";
  districts: { code: string; name: string }[];
  municipalities: { code: string; district_code: string; name: string }[];
  next?: string;
  verificationMonths: number;
}) {
  const t = useT();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const hq = municipalities.find((m) => m.code === profile?.hq_concelho_id);
  const [kind, setKind] = useState<"company" | "self_employed">(profile?.kind ?? fixedKind ?? "company");
  const [legalName, setLegalName] = useState(profile?.legal_name ?? "");
  const [nif, setNif] = useState(profile?.nif ?? "");
  const [impic, setImpic] = useState(profile?.impic_number ?? "");
  const [impicKind, setImpicKind] = useState<"" | "alvara" | "certificado">(profile?.impic_kind ?? "");
  const [insurer, setInsurer] = useState(profile?.insurance_insurer ?? "");
  const [validUntil, setValidUntil] = useState(profile?.insurance_valid_until ?? "");
  const [district, setDistrict] = useState(hq?.district_code ?? "");
  const [concelho, setConcelho] = useState(profile?.hq_concelho_id ?? "");
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [email, setEmail] = useState(profile?.email ?? "");
  const fileRef = useRef<HTMLInputElement>(null);
  const concelhos = useMemo(() => municipalities.filter((m) => m.district_code === district), [municipalities, district]);

  const save = () =>
    start(async () => {
      setError("");
      const res = await saveBusinessProfile({
        kind, legal_name: legalName, nif: nif.replace(/\s/g, ""),
        impic_number: impic.trim() || null, impic_kind: impic.trim() ? impicKind || null : null,
        insurance_insurer: insurer.trim() || null, insurance_valid_until: validUntil || null,
        hq_concelho_id: concelho || null, phone: phone.trim() || null, email: email.trim() || null,
      }, profile ? undefined : next);
      if (!res.ok) return setError(t(res.error as `${string}.${string}`));
      toast(t("work.biz.saved"));
    });

  const upload = () =>
    start(async () => {
      const f = fileRef.current?.files?.[0];
      if (!f) return;
      const fd = new FormData();
      fd.set("insurance", f);
      const res = await uploadInsurance(fd);
      if (fileRef.current) fileRef.current.value = "";
      if (!res.ok) return setError(t(res.error as `${string}.${string}`));
      toast(t("work.biz.insuranceSent"));
    });

  return (
    <>
      <Panel tint title={t("work.biz.howTitle")}>
        <p>{t("work.biz.howBody", { months: verificationMonths })}</p>
        <ul className="wlinks">
          <li><a href={OFFICIAL_LINKS.impicSearch} target="_blank" rel="noopener noreferrer">{t("work.biz.linkImpic")}</a></li>
          <li><a href={OFFICIAL_LINKS.govPt} target="_blank" rel="noopener noreferrer">{t("work.biz.linkGov")}</a></li>
        </ul>
        <p className="meta">{t("work.biz.insuranceWhy")}</p>
      </Panel>

      <Panel title={t("work.biz.identity")}>
        {!fixedKind && (
          <Field label={t("work.biz.kind")}>
            <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
              <option value="company">{t("work.biz.kind.company")}</option>
              <option value="self_employed">{t("work.biz.kind.self_employed")}</option>
            </select>
          </Field>
        )}
        <Field label={kind === "company" ? t("work.biz.legalName") : t("work.biz.fullName")}>
          <input value={legalName} maxLength={160} onChange={(e) => setLegalName(e.target.value)} />
        </Field>
        <Field label={kind === "company" ? t("work.biz.nipc") : t("work.biz.nif")}>
          <input value={nif} inputMode="numeric" maxLength={11} onChange={(e) => setNif(e.target.value)} />
        </Field>
        <Field label={kind === "company" ? t("work.biz.impic") : t("work.biz.impicOptional")}>
          <input value={impic} maxLength={40} onChange={(e) => setImpic(e.target.value)} />
        </Field>
        {impic.trim() && (
          <Field label={t("work.biz.impicKind")}>
            <select value={impicKind} onChange={(e) => setImpicKind(e.target.value as typeof impicKind)}>
              <option value="">{t("work.onb.where.choose")}</option>
              <option value="alvara">{t("work.biz.impicKind.alvara")}</option>
              <option value="certificado">{t("work.biz.impicKind.certificado")}</option>
            </select>
          </Field>
        )}
      </Panel>

      <Panel title={t("work.biz.insurance")}>
        <Field label={t("work.biz.insurer")}>
          <input value={insurer} maxLength={120} onChange={(e) => setInsurer(e.target.value)} />
        </Field>
        <Field label={t("work.biz.validUntil")}>
          <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
        </Field>
        {profile ? (
          <div className="row">
            <input ref={fileRef} type="file" accept="application/pdf,image/*" aria-label={t("work.biz.policyFile")} onChange={upload} />
            {profile.insurance_policy_file && <span className="meta">{t("work.biz.insuranceSent")}</span>}
          </div>
        ) : <p className="meta">{t("work.biz.uploadAfter")}</p>}
      </Panel>

      <Panel title={t("work.biz.contacts")}>
        <Field label={t("work.onb.where.district")}>
          <select value={district} onChange={(e) => { setDistrict(e.target.value); setConcelho(""); }}>
            <option value="">{t("work.onb.where.choose")}</option>
            {districts.map((d) => <option key={d.code} value={d.code}>{d.name}</option>)}
          </select>
        </Field>
        {district && (
          <Field label={t("work.biz.hq")}>
            <select value={concelho} onChange={(e) => setConcelho(e.target.value)}>
              <option value="">{t("work.onb.where.choose")}</option>
              {concelhos.map((m) => <option key={m.code} value={m.code}>{m.name}</option>)}
            </select>
          </Field>
        )}
        <Field label={t("work.biz.phone")}><input value={phone} type="tel" onChange={(e) => setPhone(e.target.value)} /></Field>
        <Field label={t("work.biz.email")}><input value={email} type="email" onChange={(e) => setEmail(e.target.value)} /></Field>
        <p className="meta">{t("work.biz.contactsPrivate")}</p>
      </Panel>

      {profile && ["verified", "expired", "rejected"].includes(profile.verification_status) && <p className="meta">{t("work.biz.changeResets")}</p>}
      {error && <p className="err" role="alert">{error}</p>}
      <div className="row">
        <Button onClick={save} disabled={pending || legalName.trim().length < 2 || !/^\d{9}$/.test(nif.replace(/\s/g, ""))}>
          {profile ? t("work.biz.save") : t("work.biz.create")}
        </Button>
      </div>
    </>
  );
}

