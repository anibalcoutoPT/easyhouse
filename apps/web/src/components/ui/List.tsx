// .list/.item do protótipo: um único bloco com separadores (não cartões soltos).
export function List({ children, label }: { children: React.ReactNode; label?: string }) {
  return (
    <div className="list" role="list" aria-label={label}>
      {children}
    </div>
  );
}

/** Linha da lista: texto à esquerda (cresce), ações/etiquetas à direita. */
export function ListItem({ title, meta, children }: {
  title: React.ReactNode;
  meta?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="item" role="listitem">
      <span className="tx">
        {title}
        {meta && (
          <>
            <br />
            <span className="meta">{meta}</span>
          </>
        )}
      </span>
      {children}
    </div>
  );
}
