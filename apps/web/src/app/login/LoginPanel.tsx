"use client";
import { useActionState, useRef, useState } from "react";
import { Avatar, Field } from "@/components/ui/Form";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Note } from "@/components/ui/Note";
import { useT } from "@/lib/i18n-client";
import { signIn, type SignInState } from "./actions";

export interface DemoGroupView {
  title: string;
  accounts: { email: string; name: string; desc: string; chips: { kind: "casa" | "serv" | "sup"; text: string }[] }[];
}

// Coluna direita do login: bloco "Criar conta", formulário e contas de demonstração (clique preenche o email).
export function LoginPanel({ next, demo }: {
  next?: string;
  demo: { title: string; body: string; groups: DemoGroupView[] } | null;
}) {
  const t = useT();
  const [state, action, pending] = useActionState<SignInState, FormData>(signIn, {});
  const [email, setEmail] = useState(state.email ?? "");
  const password = useRef<HTMLInputElement>(null);

  const pick = (e: string) => {
    setEmail(e);
    password.current?.focus();
    password.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  return (
    <>
      <div className="newacc">
        <div>
          <b>{t("login.new")}</b>
          <span className="meta">{t("login.newBody")}</span>
        </div>
        <Button href="/registo">{t("login.create")}</Button>
        <Button href="/trabalho" variant="ghost">{t("login.work")}</Button>
      </div>

      <h2>{t("auth.title")}</h2>
      <form action={action} className="lgForm" noValidate>
        {next && <input type="hidden" name="next" value={next} />}
        <Field label={t("auth.email")}>
          <input name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label={t("auth.password")}>
          <input ref={password} name="password" type="password" autoComplete="current-password" required />
        </Field>
        {state.error && <Note tone="error">{t("auth.error")}</Note>}
        <div className="row">
          <Button type="submit" disabled={pending}>
            {t("auth.submit")}
          </Button>
        </div>
      </form>

      {demo && (
        <>
          <h2>{demo.title}</h2>
          <p className="meta">{demo.body}</p>
          {demo.groups.map((g) => (
            <section key={g.title}>
              <h3>{g.title}</h3>
              <div className="ulist">
                {g.accounts.map((a) => (
                  <button key={a.email} className="ucard" type="button" onClick={() => pick(a.email)} aria-pressed={email === a.email}>
                    <Avatar name={a.name} small />
                    <span className="tx">
                      <b>{a.name}</b>
                      <span className="meta">{a.desc}</span>
                      {a.chips.length > 0 && (
                        <span className="chips0">
                          {a.chips.map((c) => (
                            <i key={c.text} className={`ac ${c.kind}`}>
                              {c.text}
                            </i>
                          ))}
                        </span>
                      )}
                    </span>
                    <Icon name="out" className="go" />
                  </button>
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </>
  );
}
