// .card, .nm, .meta e .kv do protótipo (cartões soltos numa .grid; listas usam List).
export function Card({ title, meta, children, className }: {
  title?: React.ReactNode;
  meta?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={["card", className].filter(Boolean).join(" ")}>
      {title && <div className="nm">{title}</div>}
      {meta && <div className="meta">{meta}</div>}
      {children}
    </div>
  );
}

export function CardGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid">{children}</div>;
}

/** Faixa de valores com divisórias dentro de um cartão (.kv). */
export function KeyValues({ items }: { items: { label: React.ReactNode; value: React.ReactNode }[] }) {
  return (
    <div className="kv">
      {items.map((it, i) => (
        <div key={i}>
          {it.label}
          <b>{it.value}</b>
        </div>
      ))}
    </div>
  );
}
