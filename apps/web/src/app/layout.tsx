import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { getLocale, getT } from "@/lib/i18n";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

export const metadata: Metadata = {
  title: "EasyHouse",
  description: "Construir casa e serviços para a casa, com garantia.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const t = await getT();
  return (
    <html lang={locale === "pt" ? "pt-PT" : locale}>
      <head>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700&family=Unbounded:wght@600;800&display=swap"
        />
      </head>
      <body className="min-h-screen">
        <header className="flex items-center justify-between px-6 py-4">
          <Link href="/" className="text-xl font-extrabold" style={{ fontFamily: "var(--font-display)" }}>
            {t("app.name")}
          </Link>
          <nav className="flex items-center gap-4 text-sm font-semibold">
            <Link href="/construir" className="text-build">{t("nav.build")}</Link>
            <Link href="/servicos" className="text-services">{t("nav.services")}</Link>
            <Link href="/admin">{t("nav.admin")}</Link>
            <LanguageSwitcher current={locale} />
          </nav>
        </header>
        <main className="mx-auto max-w-6xl px-6 pb-16">{children}</main>
      </body>
    </html>
  );
}
