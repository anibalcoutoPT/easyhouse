import Link from "next/link";
import type { Locale } from "@easyhouse/i18n";
import { getT } from "@/lib/i18n";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

// Moldura das páginas públicas do Trabalho (entrada e percurso "Procuro trabalho"): marca, idioma e conteúdo.
export async function WorkPublicFrame({ title, locale, children }: { title: string; locale: Locale; children: React.ReactNode }) {
  const t = await getT();
  return (
    <div className="wpub" data-area="work">
      <header className="wpubTop">
        <Link href="/trabalho" className="wbrand">{t("app.name")} · {t("area.work")}</Link>
        <LanguageSwitcher current={locale} all />
      </header>
      <main className="wpubMain" id="main">
        <h1>{title}</h1>
        {children}
      </main>
    </div>
  );
}
