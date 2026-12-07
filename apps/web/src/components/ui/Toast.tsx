"use client";
import { createContext, useCallback, useContext, useRef, useState } from "react";

// #toast do protótipo: uma mensagem curta em baixo, 3 segundos, anunciada aos leitores de ecrã.
const Ctx = createContext<(message: string) => void>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState("");
  const [on, setOn] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = useCallback((m: string) => {
    setMessage(m);
    setOn(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOn(false), 3000);
  }, []);

  return (
    <Ctx.Provider value={show}>
      {children}
      <div className={on ? "toast on" : "toast"} role="status" aria-live="polite">
        {message}
      </div>
    </Ctx.Provider>
  );
}

export function useToast() {
  return useContext(Ctx);
}
