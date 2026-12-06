// Peças de formulário e de página do protótipo: label.f, .tog, .panel, .av.

/** Campo com etiqueta por cima (label.f). O controlo vai em children. */
export function Field({ label, children, className }: { label: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <label className={["f", className].filter(Boolean).join(" ")}>
      {label}
      {children}
    </label>
  );
}

/** Caixa de seleção grande com texto ao lado (.tog). */
export function Toggle({ label, ...input }: { label: React.ReactNode } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="tog">
      <input type="checkbox" {...input} />
      {label}
    </label>
  );
}

export function Panel({ tint, title, children, className }: {
  tint?: boolean;
  title?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={["panel", tint ? "tint" : "", className ?? ""].join(" ").trim()}>
      {title && <h2>{title}</h2>}
      {children}
    </div>
  );
}

/** Iniciais como no protótipo (ini): palavras com maiúscula, no máximo duas letras. */
export function initials(name: string): string {
  return name
    .split(" ")
    .filter((w) => w[0] && w[0] === w[0].toUpperCase() && /\p{L}/u.test(w[0]))
    .map((w) => w[0])
    .slice(0, 2)
    .join("");
}

export function Avatar({ name, small }: { name: string; small?: boolean }) {
  return (
    <span className={small ? "av s" : "av"} aria-hidden="true">
      {initials(name)}
    </span>
  );
}
