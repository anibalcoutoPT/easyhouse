// Notas e mensagens: .note (pequena e discreta), .err (erro, anunciado), .urg (aviso âmbar).
export function Note({ tone = "note", children, id }: {
  tone?: "note" | "error" | "warning";
  children?: React.ReactNode;
  id?: string;
}) {
  if (tone === "error") {
    return (
      <p className="err" id={id} role="alert">
        {children}
      </p>
    );
  }
  if (tone === "warning") {
    return (
      <div className="urg" id={id}>
        {children}
      </div>
    );
  }
  return (
    <p className="note" id={id}>
      {children}
    </p>
  );
}
