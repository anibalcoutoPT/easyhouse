"use client";
import { useEffect, useRef } from "react";

// #modal + .dlg do protótipo, com <dialog> nativo: Esc fecha, o foco fica dentro e volta ao botão que abriu.
// Clicar fora do cartão (no fundo escurecido) também fecha.
export function Modal({ open, onClose, closeLabel, labelledBy, children }: {
  open: boolean;
  onClose: () => void;
  closeLabel: string;
  labelledBy?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={labelledBy}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dlg">
        <button className="x" type="button" aria-label={closeLabel} onClick={onClose}>
          ×
        </button>
        {children}
      </div>
    </dialog>
  );
}
