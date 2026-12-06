// Tabelas do backoffice (table/th/td do protótipo, dentro de .scroll para não rebentar em 390px).
export interface Column {
  label: React.ReactNode;
  /** Alinha à direita com números tabulares (td.n). */
  numeric?: boolean;
}

export function Table({ columns, children, className }: { columns: Column[]; children: React.ReactNode; className?: string }) {
  return (
    <div className="scroll">
      <table className={className}>
        <thead>
          <tr>
            {columns.map((c, i) => (
              <th key={i} scope="col" className={c.numeric ? "n" : undefined}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ numeric, children, colSpan, className }: {
  numeric?: boolean;
  children?: React.ReactNode;
  colSpan?: number;
  className?: string;
}) {
  return (
    <td className={[numeric ? "n" : "", className ?? ""].join(" ").trim() || undefined} colSpan={colSpan}>
      {children}
    </td>
  );
}

/** Tabela de pares chave/valor (.rkv), usada nos dados de um registo. */
export function KeyValueTable({ rows }: { rows: { label: React.ReactNode; value: React.ReactNode }[] }) {
  return (
    <table className="rkv">
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            <th scope="row">{r.label}</th>
            <td>{r.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
