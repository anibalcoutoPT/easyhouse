// .bd do protótipo (etiquetas) e o contador da barra lateral (#rail em).
export type BadgeTone = "neutral" | "eco" | "verified" | "guarantee" | "warn" | "bad";

const TONE: Record<BadgeTone, string> = {
  neutral: "bd",
  eco: "bd eco",
  verified: "bd ver",
  guarantee: "bd cg",
  warn: "bd warn",
  bad: "bd bad",
};

export function Badge({ tone = "neutral", children }: { tone?: BadgeTone; children: React.ReactNode }) {
  return <span className={TONE[tone]}>{children}</span>;
}

export function Badges({ children }: { children: React.ReactNode }) {
  return <div className="badges">{children}</div>;
}

/** Contador (só aparece quando há alguma coisa para ver). */
export function CountBadge({ count }: { count?: number }) {
  if (!count) return null;
  return <em>{count > 99 ? "99+" : count}</em>;
}
