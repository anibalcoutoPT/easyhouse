"use client";
import { useRouter } from "next/navigation";
import { isLocale, t, type Locale } from "@easyhouse/i18n";
import { useCatalog } from "@/lib/catalog-client";
import { Icon } from "@/components/ui/Icon";

// Seletor de idioma do protótipo (.lang): globo + lista. Guarda a escolha num cookie e volta a desenhar a página.
/** `icon={false}` no login e no registo (como no protótipo). */
export function LanguageSwitcher({ current, className, icon = true }: { current: Locale; className?: string; icon?: boolean }) {
  const router = useRouter();
  const cat = useCatalog();
  // Línguas ativas na lista "Línguas da interface" que já têm textos (packages/i18n).
  const langs = cat.items("ui_languages").filter((l) => isLocale(l.key));
  return (
    <label className={["lang", className].filter(Boolean).join(" ")}>
      {icon && <Icon name="globe" size="sm" />}
      <span className="sr-only">{t("lang.label", current)}</span>
      <select
        value={current}
        onChange={(e) => {
          document.cookie = `easyhouse-lang=${e.target.value}; path=/; max-age=31536000; samesite=lax`;
          document.documentElement.lang = e.target.value;
          router.refresh();
        }}
      >
        {langs.map((l) => (
          <option key={l.key} value={l.key}>
            {String(l.extra.native_name ?? l.key)}
          </option>
        ))}
      </select>
    </label>
  );
}
