"use client";

import { useEffect, useState } from "react";

/** A one-off celebratory burst. Skipped entirely under reduced motion. */
export function Confetti() {
  const [pieces, setPieces] = useState<{ l: number; d: number; c: string; s: number; r: number }[]>([]);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const colors = ["#FF7A1A", "#FFC83D", "#14B8A6", "#FF6B5B", "#A594FF"];
    setPieces(Array.from({ length: 70 }, () => ({ l: Math.random() * 100, d: Math.random() * 1.8, c: colors[Math.floor(Math.random() * colors.length)], s: 6 + Math.random() * 8, r: Math.random() * 360 })));
    const t = setTimeout(() => setPieces([]), 5200);
    return () => clearTimeout(t);
  }, []);
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {pieces.map((p, i) => (
        <span key={i} className="absolute top-0 block rounded-sm" style={{ left: `${p.l}%`, width: p.s, height: p.s * 0.45, background: p.c, transform: `rotate(${p.r}deg)`, animation: `confetti-fall ${2.8 + p.d}s ${p.d}s cubic-bezier(.2,.6,.4,1) forwards` }} />
      ))}
    </div>
  );
}
