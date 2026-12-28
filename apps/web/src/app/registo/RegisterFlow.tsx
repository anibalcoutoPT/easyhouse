"use client";
import { startTransition, useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ACCOUNT_TYPES,
  ACCOUNT_TYPE_INFO,
  DOC_MAX_BYTES,
  DOC_MIME_TYPES,
  LAND_OPTIONS,
  LICENCE_CLASSES,
  requiredDocs,
  validateRegistration,
  type AccountType,
} from "@easyhouse/shared";
import { Logo } from "@/components/drawings/Logo";
import { HouseSvg, HOUSE_STAGES } from "@/components/drawings/HouseSvg";
import { Button } from "@/components/ui/Button";
import { Field, Panel, Toggle } from "@/components/ui/Form";
import { Icon } from "@/components/ui/Icon";
import { Note } from "@/components/ui/Note";
import { useT } from "@/lib/i18n-client";
import { register, type RegisterState } from "./actions";
import { Timeline } from "./Timeline";
import { useCatalog } from "@/lib/catalog-client";

// Porta de regHTML(): à esquerda papel quadriculado com os passos; à direita
// 1) tipo de conta (RTYPES), 2) dados e documentos (campos por tipo, RDOCS), 3) pedido enviado.
export function RegisterFlow({ awaiting }: { awaiting: boolean }) {
  const t = useT();
  const cat = useCatalog();
  const router = useRouter();
  const [type, setType] = useState<AccountType | null>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [clientError, setClientError] = useState<string>("");
  const [state, action, pending] = useActionState<RegisterState, FormData>(register, {});

  // Conta por validar que voltou a abrir /registo (sem ter acabado de enviar): vai para o estado.
  useEffect(() => {
    if (awaiting && !state.sent) router.replace("/registo/estado");
  }, [awaiting, state.sent, router]);

  // Depois de enviado, o passo 3 vem do próprio estado (sem setState no efeito); o efeito só sobe a página.
  const currentStep = state.sent ? 3 : step;
  useEffect(() => {
    if (state.sent) window.scrollTo(0, 0);
  }, [state.sent]);

  const steps = [t("reg.step.type"), t("reg.step.data"), t("reg.step.review")];

  const choose = (k: AccountType) => {
    setType(k);
    setStep(2);
    setClientError("");
    window.scrollTo(0, 0);
  };

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    // Sem <form action>: o React 19 limparia o formulário depois de um erro do servidor.
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const v = validateRegistration({
      type: String(fd.get("type")),
      name: String(fd.get("name") ?? ""),
      email: String(fd.get("email") ?? ""),
      phone: String(fd.get("phone") ?? ""),
      district: String(fd.get("district") ?? ""),
      password: String(fd.get("password") ?? ""),
      terms: fd.get("terms") === "on",
      extra: { licence: String(fd.get("licence") ?? "") },
    }, cat.districts());
    if (!v.ok) return setClientError(t(`reg.err.${v.error}`));
    for (const doc of type ? requiredDocs(cat, type) : []) {
      const f = fd.get(`doc_${doc}`);
      if (f instanceof File && f.size > 0 && (f.size > DOC_MAX_BYTES || !(DOC_MIME_TYPES as readonly string[]).includes(f.type))) {
        return setClientError(t("reg.err.file"));
      }
    }
    setClientError("");
    startTransition(() => action(fd));
  };

  const error = clientError || (state.error ? t(`reg.err.${state.error}`) : "");

  return (
    <>
      <div className="lgL">
        <div className="lgBrand">
          <Logo />
          <b>{t("app.name")}</b>
        </div>
        <h1>{t("reg.left.title")}</h1>
        <p>{t("reg.left.body")}</p>
        <ol className="rsteps" aria-label={t("reg.steps")}>
          {steps.map((s, i) => (
            <li key={s} className={i + 1 < currentStep ? "done" : i + 1 === currentStep ? "now" : undefined} aria-current={i + 1 === currentStep ? "step" : undefined}>
              <b>{s}</b>
              {i === 0 && type && <span>{t(`reg.type.${type}.title`)}</span>}
            </li>
          ))}
        </ol>
        <div className="lgHouse">
          <HouseSvg done={HOUSE_STAGES} label={t("house.aria", { done: HOUSE_STAGES })} />
        </div>
      </div>

      <div className="lgR">
        {currentStep === 1 && (
          <>
            <h2>{t("reg.choose.title")}</h2>
            <p className="meta">{t("reg.choose.body")}</p>
            <div className="rtypes">
              {ACCOUNT_TYPES.map((k) => (
                <button key={k} className="rtype" type="button" aria-pressed={type === k} onClick={() => choose(k)}>
                  <span className="cat">
                    <Icon name={ACCOUNT_TYPE_INFO[k].icon} />
                  </span>
                  <span className="tx">
                    <b>{t(`reg.type.${k}.title`)}</b>
                    <span className="meta">{t(`reg.type.${k}.desc`)}</span>
                    <span className={ACCOUNT_TYPE_INFO[k].auto ? "rsla ok" : "rsla"}>{t(`reg.type.${k}.sla`)}</span>
                  </span>
                </button>
              ))}
            </div>
            <Note>
              <span style={{ display: "block", marginTop: 12 }}>{t("reg.choose.invite")}</span>
            </Note>
            <div className="row" style={{ marginTop: 14 }}>
              <Button variant="ghost" href="/login">
                {t("reg.haveAccount")}
              </Button>
            </div>
          </>
        )}

        {currentStep === 2 && type && (
          <>
            <Button variant="bar" icon="back" onClick={() => setStep(1)}>
              {t("reg.changeType")}
            </Button>
            <h2 style={{ marginTop: 8 }}>{t(`reg.type.${type}.title`)}</h2>
            <p className="meta">{t(`reg.type.${type}.sla`)}</p>
            <RegisterForm type={type} onSubmit={onSubmit} pending={pending} error={error} />
          </>
        )}

        {currentStep === 3 && state.sent && (
          <>
            <h2>{t("reg.sent.title")}</h2>
            {state.sent.confirmEmail ? (
              <p className="meta">{t("reg.confirmEmail")}</p>
            ) : (
              <p className="meta">
                {t("reg.sent.body", { name: state.sent.name, sla: t(`reg.type.${state.sent.type}.sla`) })}
              </p>
            )}
            <Timeline
              status="pending"
              created={new Date().toLocaleDateString()}
              sla={t(`reg.type.${state.sent.type}.sla`)}
              t={(k) => t(k)}
            />
            <Panel tint>
              <b>{t("reg.sent.nextTitle")}</b>
              <p className="meta" style={{ margin: "4px 0 0" }}>
                {t("reg.sent.nextBody")}
              </p>
            </Panel>
            <div className="row">
              {!state.sent.confirmEmail && <Button href="/registo/estado">{t("reg.sent.enter")}</Button>}
              <Button variant="ghost" href="/login">
                {t("reg.sent.home")}
              </Button>
            </div>
          </>
        )}
      </div>
    </>
  );
}

function RegisterForm({ type, onSubmit, pending, error }: {
  type: AccountType;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  pending: boolean;
  error: string;
}) {
  const t = useT();
  const cat = useCatalog();
  const text = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Field label={label}>
      <input name={name} type="text" {...props} />
    </Field>
  );
  const isHome = type === "client" || type === "family";
  const docs = requiredDocs(cat, type);

  return (
    <form className="rform" onSubmit={onSubmit} noValidate aria-describedby="rgerr">
      <input type="hidden" name="type" value={type} />
      <fieldset>
        <legend>{t("reg.form.you")}</legend>
        <div className="rgrid">
          {text("name", type === "builder" ? t("reg.f.nameResp") : t("reg.f.name"), { autoComplete: "name", required: true })}
          {text("email", t("reg.f.email"), { type: "email", autoComplete: "email", required: true })}
          {text("phone", t("reg.f.phone"), { type: "tel", autoComplete: "tel", required: true })}
          <Field label={t("reg.f.district")}>
            <select name="district" defaultValue="" required>
              <option value="" disabled>
                {t("reg.f.choose")}
              </option>
              {cat.districts().map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </Field>
          {text("password", t("reg.f.password"), { type: "password", autoComplete: "new-password", minLength: 8, required: true })}
        </div>
      </fieldset>

      <fieldset>
        <legend>{isHome ? t("reg.form.home") : t("reg.form.activity")}</legend>
        <div className="rgrid">
          {type === "professional" && (
            <>
              <Field label={t("reg.f.profession")}>
                <select name="profession">
                  {cat.keys("service_categories").map((p) => (
                    <option key={p} value={p}>
                      {cat.label("service_categories", p)}
                    </option>
                  ))}
                </select>
              </Field>
              {text("nif", t("reg.f.nif"), { inputMode: "numeric" })}
              {text("years", t("reg.f.years"), { type: "number", min: 0, max: 70 })}
              <Toggle name="activity" defaultChecked label={t("reg.f.activity")} />
            </>
          )}
          {type === "builder" && (
            <>
              {text("company", t("reg.f.company"), { autoComplete: "organization" })}
              {text("nif", t("reg.f.companyNif"), { inputMode: "numeric" })}
              {text("licence", t("reg.f.licence"), { required: true })}
              <Field label={t("reg.f.licenceClass")}>
                <select name="licenceClass">
                  {LICENCE_CLASSES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
            </>
          )}
          {type === "inspector" && (
            <>
              {text("order", t("reg.f.order"))}
              {text("nif", t("reg.f.nif"), { inputMode: "numeric" })}
            </>
          )}
          {type === "family" && (
            <>
              {text("municipality", t("reg.f.municipalityBuild"))}
              <Field label={t("reg.f.land")}>
                <select name="land">
                  {LAND_OPTIONS.map((o) => (
                    <option key={o} value={o}>
                      {t(`reg.land.${o}`)}
                    </option>
                  ))}
                </select>
              </Field>
            </>
          )}
          {type === "client" && text("municipality", t("reg.f.municipality"))}
        </div>
      </fieldset>

      {docs.length > 0 && (
        <fieldset>
          <legend>{t("reg.form.docs")}</legend>
          <Note>{t("reg.form.docsNote")}</Note>
          <div className="rgrid">
            {docs.map((d) => (
              <Field key={d} label={cat.label("document_types", d)}>
                <input name={`doc_${d}`} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" />
              </Field>
            ))}
          </div>
        </fieldset>
      )}

      <Toggle name="terms" label={t("reg.f.terms")} />
      <p className="err" id="rgerr" role="alert">
        {error}
      </p>
      <div className="row">
        <Button type="submit" disabled={pending}>
          {pending ? t("reg.submitting") : ACCOUNT_TYPE_INFO[type].auto ? t("reg.submit.auto") : t("reg.submit.review")}
        </Button>
        <Button variant="ghost" href="/login">
          {t("common.cancel")}
        </Button>
      </div>
    </form>
  );
}
