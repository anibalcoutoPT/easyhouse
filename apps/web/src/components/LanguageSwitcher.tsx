"use client";
import { useRouter } from "next/navigation";
import { LOCALES, t, type Locale } from "@easyhouse/i18n";
import { Icon } from "@/components/ui/Icon";

// Seletor de idioma do protótipo (.lang): globo + lista. Guarda a escolha num cookie e volta a desenhar a página.
/** `icon={false}` no login e no registo (como no protótipo). */
export function LanguageSwitcher({ current, className, icon = true }: { current: Locale; className?: string; icon?: boolean }) {
  const router = useRouter();
  return (
    <label className={["lang", className].filter(Boolean).join(" ")}>
      {icon && <Icon name="globe" size="sm" />}
      <span className="sr-only">{t("lang.label", current)}</span>
      <select
        value={current}
        onChange={(e) => {
          document.cookie = `easyhouse-lang=${e.target.value}; path=/; max-age=31536000; samesite=lax`;
          document.documentElement.lang = e.target.value === "pt" ? "pt-PT" : e.target.value;
          router.refresh();
        }}
      >
        {LOCALES.map((l) => (
          <option key={l} value={l}>
            {t(`lang.${l}` as "lang.pt", l)}
          </option>
        ))}
      </select>
    </label>
  );
}
