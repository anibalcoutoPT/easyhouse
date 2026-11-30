"use client";
import { useRouter } from "next/navigation";
import { LOCALES, t, type Locale } from "@easyhouse/i18n";

export function LanguageSwitcher({ current }: { current: Locale }) {
  const router = useRouter();
  return (
    <select
      aria-label="Idioma / Language"
      value={current}
      onChange={(e) => {
        document.cookie = `easyhouse-lang=${e.target.value}; path=/; max-age=31536000; samesite=lax`;
        router.refresh();
      }}
      className="rounded-full border px-3 py-1"
    >
      {LOCALES.map((l) => (
        <option key={l} value={l}>{t(`lang.${l}` as "lang.pt", l)}</option>
      ))}
    </select>
  );
}
