// Porta fiel de logoSVG() do protótipo: quadrado na cor da área com a casa em traço branco.
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">
      <rect width="40" height="40" rx="9" fill="var(--acc)" />
      <path d="M9 20.5L20 12l11 8.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M13.5 19v10.5h13V19" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" strokeOpacity=".85" />
      <path d="M18 29.5v-5h4v5" fill="none" stroke="#fff" strokeWidth="2" />
    </svg>
  );
}
