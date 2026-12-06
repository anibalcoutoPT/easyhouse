import { Fragment } from "react";

/**
 * Texto traduzido com marcadores <nome> substituídos por elementos.
 * rich(t("login.sub"), { build: <b>{t("area.build")}</b> })
 */
export function rich(text: string, parts: Record<string, React.ReactNode>): React.ReactNode {
  return text.split(/(<[a-z]+>)/g).map((chunk, i) => {
    const m = chunk.match(/^<([a-z]+)>$/);
    return <Fragment key={i}>{m && m[1] && m[1] in parts ? parts[m[1]] : chunk}</Fragment>;
  });
}
