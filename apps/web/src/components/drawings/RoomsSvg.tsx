"use client";
import { useT } from "@/lib/i18n-client";

// Porta fiel de roomsSVG(sel) do protótipo: casa em corte com divisões clicáveis (Serviços → Procurar).
// Cada divisão é um botão: foco com Tab, Enter/Espaço escolhe, aria-pressed indica a escolhida.
export const ROOM_IDS = ["roof", "bedroom", "bathroom", "living", "entrance", "kitchen", "garden"] as const;
export type RoomId = (typeof ROOM_IDS)[number];

export function RoomsSvg({ selected, onSelect }: { selected?: RoomId | null; onSelect: (room: RoomId) => void }) {
  const t = useT();

  const handlers = (id: RoomId) => ({
    role: "button" as const,
    tabIndex: 0,
    "aria-pressed": selected === id,
    "aria-label": t(`room.${id}`),
    className: "room",
    onClick: () => onSelect(id),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onSelect(id);
      }
    },
  });

  const R = (id: RoomId, x: number, y: number, w: number, h: number, extra?: React.ReactNode) => {
    const on = selected === id;
    return (
      <g {...handlers(id)}>
        <rect x={x} y={y} width={w} height={h} fill={on ? "var(--acc)" : "var(--roomf)"} stroke="var(--ink)" strokeOpacity=".35" strokeWidth="1.5" />
        {extra}
        <text x={x + 8} y={y + 20} fill={on ? "#fff" : "var(--ink)"} aria-hidden="true">
          {t(`room.${id}`)}
        </text>
      </g>
    );
  };

  const roofOn = selected === "roof";
  const gardenOn = selected === "garden";

  // role="group" em vez de role="img" (do protótipo): com "img" os botões ficariam invisíveis aos leitores de ecrã.
  return (
    <svg className="rooms" viewBox="0 0 420 330" role="group" aria-label={t("rooms.aria")}>
      <rect x="0" y="292" width="420" height="38" fill="var(--ground)" />
      <g {...handlers("roof")}>
        <path d="M30 122L210 28l180 94z" fill={roofOn ? "var(--acc)" : "var(--roof)"} stroke="var(--ink)" strokeOpacity=".35" strokeWidth="1.5" />
        <text x="210" y="96" textAnchor="middle" fill="#fff" aria-hidden="true">{t("room.roof")}</text>
      </g>
      {R("bedroom", 50, 122, 160, 85, <>
        <rect x="70" y="172" width="70" height="26" rx="4" fill="var(--ink)" opacity=".12" />
        <rect x="70" y="166" width="20" height="12" rx="3" fill="var(--ink)" opacity=".18" />
      </>)}
      {R("bathroom", 210, 122, 160, 85, <>
        <rect x="290" y="176" width="66" height="22" rx="10" fill="var(--ink)" opacity=".12" />
        <path d="M236 198v-22h14v22" fill="none" stroke="var(--ink)" strokeOpacity=".25" strokeWidth="3" />
      </>)}
      {R("living", 50, 207, 125, 85, <>
        <rect x="64" y="260" width="78" height="22" rx="6" fill="var(--ink)" opacity=".12" />
        <rect x="146" y="236" width="20" height="46" rx="2" fill="var(--ink)" opacity=".08" />
      </>)}
      {R("entrance", 175, 207, 65, 85, <rect x="191" y="236" width="32" height="56" rx="2" fill="var(--ink)" opacity=".14" />)}
      {R("kitchen", 240, 207, 130, 85, <>
        <rect x="254" y="258" width="104" height="24" fill="var(--ink)" opacity=".12" />
        <path d="M300 258v-12h10" fill="none" stroke="var(--ink)" strokeOpacity=".3" strokeWidth="3" />
      </>)}
      <g {...handlers("garden")}>
        <rect x="0" y="292" width="420" height="38" fill={gardenOn ? "var(--acc)" : "transparent"} />
        <circle cx="396" cy="262" r="20" fill="var(--mint)" />
        <circle cx="20" cy="270" r="14" fill="var(--mint)" />
        <text x="20" y="318" fill={gardenOn ? "#fff" : "var(--ink)"} aria-hidden="true">{t("room.garden")}</text>
      </g>
    </svg>
  );
}
