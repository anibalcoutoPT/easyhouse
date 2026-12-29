"use client";
import { useRouter } from "next/navigation";
import { isFullLocale, isLocale, t, type Locale } from "@easyhouse/i18n";
import { useCatalog } from "@/lib/catalog-client";
import { Icon } from "@/components/ui/Icon";

// Seletor de idioma do protótipo (.lang): globo + lista. Guarda a escolha num cookie e volta a desenhar a página.
/** `icon={false}` no login e no registo (como no protótipo). `all`: também as línguas só com os textos do trabalhador. */
export function LanguageSwitcher({ current, className, icon = true, all = false }: { current: Locale; className?: string; icon?: boolean; all?: boolean }) {
  const router = useRouter();
  const cat = useCatalog();
  // Línguas ativas na lista "Línguas da interface" que já têm textos (packages/i18n).
  // Fora da área do trabalhador só pt-PT e en (as outras línguas só têm esses textos); mantém a atual na lista.
  const langs = cat.items("ui_languages").filter((l) => isLocale(l.key) && (all || isFullLocale(l.key) || l.key === current));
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
