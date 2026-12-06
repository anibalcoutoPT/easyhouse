// .stats/.stat do protótipo: faixa de KPIs com divisórias, números tabulares.
export function Stats({ items }: { items: { value: React.ReactNode; label: React.ReactNode }[] }) {
  return (
    <div className="stats">
      {items.map((it, i) => (
        <Stat key={i} value={it.value} label={it.label} />
      ))}
    </div>
  );
}

export function Stat({ value, label }: { value: React.ReactNode; label: React.ReactNode }) {
  return (
    <div className="stat">
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}
