import { redirect } from "next/navigation";
import { getAccess, isAwaitingValidation } from "@/lib/access";
import { getLocale } from "@/lib/i18n";
import { landingPath } from "@/lib/landing";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { RegisterFlow } from "./RegisterFlow";

// /registo — porta de regHTML() (3 passos). Quem já tem conta ativa vai para o seu destino.
// Quem acabou de pedir uma conta com validação fica aqui para ver o passo 3 (o signUp grava a sessão
// e o Next volta a desenhar esta página); se abrir /registo mais tarde, o RegisterFlow manda-o para o estado.
export default async function RegisterPage() {
  const me = await getAccess();
  const awaiting = me ? await isAwaitingValidation(me) : false;
  if (me && !awaiting) redirect(await landingPath());
  const locale = await getLocale();
  return (
    <div className="login">
      <LanguageSwitcher current={locale} className="lgLang" icon={false} />
      <RegisterFlow awaiting={awaiting} />
    </div>
  );
}
