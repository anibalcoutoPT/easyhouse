"use client";
import { useT } from "@/lib/i18n-client";

// mapSVG() do protótipo: Portugal continental esquemático, um círculo por distrito com o número de
// construtores (com os filtros de solução e ECO já aplicados). Tocar num distrito filtra a lista.
// Os círculos são botões (teclado: Tab + Enter/Espaço) com aria-pressed.
const GEO: Record<string, [number, number]> = {
  Braga: [-8.42, 41.55], Porto: [-8.61, 41.15], Coimbra: [-8.43, 40.2], Leiria: [-8.8, 39.74],
  "Santarém": [-8.68, 39.23], Lisboa: [-9.14, 38.72], "Évora": [-7.9, 38.57], Faro: [-7.93, 37.02],
};
const OUT: [number, number][] = [
  [-8.87, 41.87], [-8.2, 42.15], [-7.4, 41.85], [-6.9, 41.95], [-6.2, 41.6], [-6.9, 41.0], [-6.8, 40.3], [-7.0, 39.67],
  [-7.5, 39.65], [-7.0, 39.0], [-7.4, 38.5], [-7.0, 38.2], [-7.5, 37.6], [-7.4, 37.18], [-8.0, 37.0], [-8.99, 37.02],
  [-8.8, 37.9], [-9.2, 38.4], [-9.5, 38.75], [-9.35, 39.4], [-8.9, 40.1], [-8.65, 41.0],
];
const P = ([lo, la]: [number, number]): [number, number] => [
  Math.round(((lo + 9.7) * 0.76 * 60 + 6) * 10) / 10,
  Math.round(((42.3 - la) * 60 + 6) * 10) / 10,
];

export function DistrictMap({ counts, selected, onSelect }: {
  counts: Record<string, number>;
  selected: string;
  onSelect: (district: string) => void;
}) {
  const t = useT();
  return (
    <aside className="map" aria-label={t("build.map.aria")}>
      <h3>{t("build.map.title")}</h3>
      <span className="note">{t("build.map.schematic")}</span>
      <svg viewBox="0 0 180 340" role="group" aria-label={t("build.map.svgAria")}>
        <polygon
          points={OUT.map((p) => P(p).join(",")).join(" ")}
          fill="color-mix(in srgb,var(--blue) 10%,var(--bg))" stroke="var(--blue)" strokeWidth="1.2" strokeLinejoin="round"
        />
        {Object.entries(GEO).map(([d, g]) => {
          const [x, y] = P(g);
          const n = counts[d] ?? 0;
          const on = selected === d;
          const pick = () => onSelect(on ? "all" : d);
          return (
            <g
              key={d}
              className="pt"
              role="button"
              tabIndex={0}
              aria-pressed={on}
              aria-label={t("build.map.district", { district: d, n })}
              data-testid={`map-${d}`}
              onClick={pick}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  pick();
                }
              }}
            >
              <circle cx={x} cy={y} r={n ? 7 + n * 3 : 4} fill={n ? (on ? "var(--terra)" : "var(--blue)") : "var(--line)"} stroke="var(--bg)" strokeWidth="1.5" />
              {n > 0 && <text x={x} y={y + 3.5} textAnchor="middle" style={{ fill: "#fff", stroke: "none" }}>{n}</text>}
              <text x={x + (n ? 11 + n * 3 : 7)} y={y + 3}>{d}</text>
            </g>
          );
        })}
      </svg>
      <p className="note">
        {t("build.map.tap")}
        {selected !== "all" && (
          <> <button className="chip" type="button" onClick={() => onSelect("all")}>{t("build.map.all")}</button></>
        )}
      </p>
    </aside>
  );
}
