"use client";

// .chip com aria-pressed (filtros e escolhas). Agrupar em ChipGroup (role="group").
export function Chip({ pressed, onClick, children, disabled }: {
  pressed?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button type="button" className="chip" aria-pressed={pressed ?? false} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}

export function ChipGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {children}
    </div>
  );
}
