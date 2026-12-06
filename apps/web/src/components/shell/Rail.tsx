"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { IconName } from "@easyhouse/shared";
import { Icon } from "@/components/ui/Icon";
import { CountBadge } from "@/components/ui/Badge";
import { Logo } from "@/components/drawings/Logo";

export interface RailTab {
  href: string;
  label: string;
  icon: IconName;
  count?: number;
}

// #rail do protótipo: logótipo + separadores do papel com ícone, nome e contador.
// Em <760px o CSS transforma-a em barra inferior (sem o logótipo).
export function Rail({ brandHref, brandLabel, navLabel, tabs }: {
  brandHref: string;
  brandLabel: string;
  navLabel: string;
  tabs: RailTab[];
}) {
  const path = usePathname();
  return (
    <nav className="rail" aria-label={navLabel}>
      <Link className="brand" href={brandHref} aria-label={brandLabel}>
        <Logo />
        <span>{brandLabel}</span>
      </Link>
      {tabs.map((t) => {
        const current = path === t.href || path.startsWith(t.href + "/");
        return (
          <Link key={t.href} href={t.href} className="tabl" aria-current={current ? "page" : undefined}>
            <Icon name={t.icon} />
            <span>{t.label}</span>
            <CountBadge count={t.count} />
          </Link>
        );
      })}
    </nav>
  );
}
