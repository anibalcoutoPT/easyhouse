import { redirect } from "next/navigation";
import { getAccess } from "@/lib/access";
import { getLocale, getT } from "@/lib/i18n";
import { landingPath } from "@/lib/landing";
import { IS_DEMO } from "@/lib/env";
import { rich } from "@/lib/rich";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, type DemoGroup } from "@/lib/demo-accounts";
import { Logo } from "@/components/drawings/Logo";
import { HouseSvg, HOUSE_STAGES } from "@/components/drawings/HouseSvg";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { LoginPanel, type DemoGroupView } from "./LoginPanel";

// Porta de loginHTML() do protótipo: à esquerda papel quadriculado, marca, frase e a casa completa;
// à direita "Novo na EasyHouse? → Criar conta", o formulário e (só local/staging) as contas de demonstração.
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await getAccess()) redirect(await landingPath());
  const [t, locale, { next }] = await Promise.all([getT(), getLocale(), searchParams]);

  const groups: DemoGroupView[] = IS_DEMO
    ? (["build", "services", "ops", "pending"] as DemoGroup[]).map((g) => ({
        title: t(`login.demo.group.${g}`),
        accounts: DEMO_ACCOUNTS.filter((a) => a.group === g).map((a) => ({
          email: a.email,
          name: a.name,
          desc: t(`demo.${a.key}`),
          chips: [
            ...(a.build ? [{ kind: "casa" as const, text: t("login.demo.chip", { area: t("area.build"), role: t(`role.build.${a.build}`) }) }] : []),
            ...(a.services ? [{ kind: "serv" as const, text: t("login.demo.chip", { area: t("area.services"), role: t(`role.services.${a.services}`) }) }] : []),
            ...(a.superadmin ? [{ kind: "sup" as const, text: t("login.demo.manages") }] : []),
          ],
        })),
      }))
    : [];

  return (
    <div className="login">
      <LanguageSwitcher current={locale} className="lgLang" icon={false} />
      <div className="lgL">
        <div className="lgBrand">
          <Logo />
          <b>{t("app.name")}</b>
        </div>
        <h1>{t("login.lead")}</h1>
        <p>{rich(t("login.sub"), { build: <b>{t("area.build")}</b>, services: <b>{t("area.services")}</b> })}</p>
        <div className="lgHouse">
          <HouseSvg done={HOUSE_STAGES} label={t("house.aria", { done: HOUSE_STAGES })} />
        </div>
      </div>
      <div className="lgR">
        <LoginPanel
          next={next}
          demo={IS_DEMO ? { title: t("login.demo.title"), body: t("login.demo.body", { password: DEMO_PASSWORD }), groups } : null}
        />
      </div>
    </div>
  );
}
