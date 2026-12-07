import Link from "next/link";
import type { IconName } from "@easyhouse/shared";
import { Icon } from "./Icon";

// Controlo segmentado do protótipo (#areaSw): usado no seletor Construir | Serviços e em vistas alternativas.
export interface TabItem {
  href: string;
  label: string;
  current?: boolean;
  icon?: IconName;
  /** Texto para leitores de ecrã junto ao ícone (ex.: "sem acesso"). */
  iconLabel?: string;
}

export function Tabs({ label, items }: { label: string; items: TabItem[] }) {
  return (
    <nav className="area-sw" aria-label={label}>
      {items.map((it) => (
        <Link key={it.href} href={it.href} aria-current={it.current ? "true" : undefined}>
          {it.icon && <Icon name={it.icon} size="sm" />}
          {it.label}
          {it.iconLabel && <span className="sr-only">({it.iconLabel})</span>}
        </Link>
      ))}
    </nav>
  );
}
