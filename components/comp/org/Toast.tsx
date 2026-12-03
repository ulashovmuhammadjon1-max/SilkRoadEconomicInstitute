"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

const Ctx = createContext<(msg: string, ok?: boolean) => void>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastHost({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: number; msg: string; ok: boolean }[]>([]);
  const push = useCallback((msg: string, ok = true) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, msg, ok }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4000);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-4 left-1/2 z-[80] flex w-[min(92vw,420px)] -translate-x-1/2 flex-col gap-2">
        {items.map((i) => (
          <p key={i.id} role={i.ok ? "status" : "alert"} className={`pop-in rounded-2xl px-5 py-3 font-semibold shadow-xl ${i.ok ? "bg-pop-ink text-white" : "bg-pop-coral text-pop-ink"}`}>
            {i.msg}
          </p>
        ))}
      </div>
    </Ctx.Provider>
  );
}
