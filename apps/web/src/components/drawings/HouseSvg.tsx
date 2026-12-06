// Porta fiel de houseSVG(stages) do protótipo: alçado da casa que se constrói uma camada por etapa.
// `done` = número de etapas pagas antes da primeira por pagar (0–7). Camadas já feitas a 100 %,
// a etapa atual a 38 % e tracejada, as seguintes escondidas; a grua some quando a casa está pronta.
// Sem hooks: serve em componentes de servidor e de cliente. `label` é o texto para leitores de ecrã
// (t("house.aria", { done })).
export const HOUSE_STAGES = 7;

export function stagesDone(stages: readonly string[], paid = "paid"): number {
  const k = stages.findIndex((s) => s !== paid);
  return k < 0 ? HOUSE_STAGES : k;
}

export function HouseSvg({ done, label }: { done: number; label: string }) {
  const cur = Math.max(0, Math.min(HOUSE_STAGES, done));
  const L = (i: number) => (i < cur ? 1 : i === cur ? 0.38 : 0);
  const dash = (i: number) => (i === cur ? "5 4" : undefined);
  const ink = { stroke: "var(--ink)" } as const;

  return (
    <svg className="house" viewBox="0 0 400 300" role="img" aria-label={label}>
      <rect x="0" y="250" width="400" height="50" fill="var(--ground)" />
      <path d="M0 250h400" {...ink} strokeOpacity=".6" strokeWidth="1.5" />
      {/* grua */}
      <g opacity={cur < HOUSE_STAGES ? 1 : 0}>
        <path d="M352 250V64M300 70h96M352 64l-10 6M330 70v26" stroke="var(--acc)" strokeWidth="3" fill="none" />
        <path d="M326 96h8v8h-8z" fill="var(--acc)" />
      </g>
      {/* 1. adjudicação e estaleiro: estacas de implantação */}
      <g opacity={L(0)} strokeDasharray={dash(0)}>
        <path d="M60 250v-22M66 250v-22M58 236h12M330 250v-22M336 250v-22M328 236h12" stroke="var(--mut)" strokeWidth="2" />
      </g>
      {/* 2. fundações */}
      <g opacity={L(1)}>
        <rect x="88" y="236" width="224" height="14" rx="2" fill="var(--roof)" fillOpacity=".55" strokeDasharray={dash(1)} />
      </g>
      {/* 3. estrutura */}
      <g opacity={L(2)} {...ink} strokeOpacity=".55" strokeWidth="2.5" fill="none" strokeDasharray={dash(2)}>
        <path d="M96 236V140M164 236V140M236 236V140M304 236V140M96 188h208M96 140h208M84 142l116-74 116 74" />
      </g>
      {/* 4. cobertura e envolvente */}
      <g opacity={L(3)}>
        <rect x="96" y="140" width="208" height="96" fill="var(--wall)" {...ink} strokeOpacity=".7" strokeWidth="1.5" strokeDasharray={dash(3)} />
        <path d="M80 144l120-80 120 80z" fill="var(--roof)" strokeDasharray={dash(3)} />
        <path d="M80 144l120-80 120 80" {...ink} strokeOpacity=".7" strokeWidth="1.5" fill="none" />
      </g>
      {/* 5. instalações: painéis solares e bomba de calor */}
      <g opacity={L(4)}>
        <path d="M150 116l34-22 30 0-34 22z M208 116l34-22 30 0-34 22z" fill="var(--ink)" opacity=".8" />
        <rect x="306" y="214" width="26" height="22" rx="3" fill="var(--pan)" stroke="var(--mut)" />
        <circle cx="319" cy="225" r="6" fill="none" stroke="var(--mut)" />
      </g>
      {/* 6. acabamentos: janelas e porta */}
      <g opacity={L(5)}>
        <rect x="116" y="156" width="40" height="26" rx="3" fill="var(--glass)" {...ink} strokeOpacity=".6" strokeWidth="1.2" />
        <rect x="244" y="156" width="40" height="26" rx="3" fill="var(--glass)" {...ink} strokeOpacity=".6" strokeWidth="1.2" />
        <rect x="116" y="198" width="40" height="26" rx="3" fill="var(--glass)" {...ink} strokeOpacity=".6" strokeWidth="1.2" />
        <rect x="182" y="190" width="36" height="46" rx="3" fill="var(--acc)" />
        <circle cx="211" cy="214" r="2.5" fill="#fff" />
        <rect x="244" y="198" width="40" height="26" rx="3" fill="var(--glass)" {...ink} strokeOpacity=".6" strokeWidth="1.2" />
      </g>
      {/* 7. conclusão: jardim, caminho e bandeira */}
      <g opacity={L(6)}>
        <circle cx="72" cy="238" r="14" fill="var(--mint)" />
        <circle cx="56" cy="244" r="9" fill="var(--mint)" opacity=".8" />
        <circle cx="336" cy="240" r="12" fill="var(--mint)" />
        <path d="M190 250l-14 50h48l-14-50z" fill="var(--line2)" />
        <path d="M200 64V30" stroke="var(--ink)" strokeWidth="2" />
        <path d="M200 30h34l-8 8 8 8h-34z" fill="var(--mint)" />
      </g>
    </svg>
  );
}
