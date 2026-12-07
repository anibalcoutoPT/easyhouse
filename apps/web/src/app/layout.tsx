import type { Metadata } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import "./globals.css";
import { getLocale, getT } from "@/lib/i18n";
import { I18nProvider } from "@/lib/i18n-client";
import { ToastProvider } from "@/components/ui/Toast";

// Letra do protótipo, servida pelo próprio site (sem pedidos ao Google no browser).
const font = Schibsted_Grotesk({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700", "800"], variable: "--font-sg", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("app.name"), description: t("app.tagline") };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale === "pt" ? "pt-PT" : locale} className={font.variable}>
      <body>
        <I18nProvider locale={locale}>
          <ToastProvider>{children}</ToastProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
