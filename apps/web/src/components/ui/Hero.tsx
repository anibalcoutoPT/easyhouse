// .hero do protótipo: texto + desenho sobre papel quadriculado (.heroPic).
// Construir: texto à esquerda, casa à direita. Serviços (.hero.serv): colunas trocadas de largura e,
// em ecrã estreito, o desenho passa para baixo.
export function Hero({ variant = "build", kicker, title, sub, children, picture, pct }: {
  variant?: "build" | "services";
  kicker?: React.ReactNode;
  title: React.ReactNode;
  sub?: React.ReactNode;
  children?: React.ReactNode;
  picture: React.ReactNode;
  /** Etiqueta no canto do desenho (ex.: "57 %" / "construída"). */
  pct?: { value: React.ReactNode; label: React.ReactNode };
}) {
  return (
    <div className={variant === "services" ? "hero serv" : "hero"}>
      <div>
        {kicker && <p className="kick">{kicker}</p>}
        <h1>{title}</h1>
        {sub && <p className="sub">{sub}</p>}
        {children}
      </div>
      <div className="heroPic">
        {picture}
        {pct && (
          <div className="pct">
            <b>{pct.value}</b>
            <span>{pct.label}</span>
          </div>
        )}
      </div>
    </div>
  );
}
