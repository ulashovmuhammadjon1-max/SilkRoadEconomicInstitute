"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Polls /api/competition/state (~every 2s) and tracks the server-clock offset,
 * so timers are computed from the server's time, not the device clock.
 */
export function useLive<T extends { serverNow: number }>(initial: T, intervalMs = 2000) {
  const [state, setState] = useState<T>(initial);
  const [offset, setOffset] = useState(0); // serverNow - Date.now()
  const [online, setOnline] = useState(true);
  const busy = useRef(false);
  useEffect(() => {
    setOffset(initial.serverNow - Date.now());
    let stopped = false;
    const tick = async () => {
      if (busy.current || document.visibilityState === "hidden") return;
      busy.current = true;
      const sent = Date.now();
      try {
        const r = await fetch("/api/competition/state", { cache: "no-store" });
        if (r.ok) {
          const data = (await r.json()) as T;
          const rtt = Date.now() - sent;
          if (!stopped) {
            setState(data);
            setOffset(data.serverNow + rtt / 2 - Date.now());
            setOnline(true);
          }
        } else if (!stopped) setOnline(false);
      } catch {
        if (!stopped) setOnline(false);
      } finally {
        busy.current = false;
      }
    };
    const id = setInterval(tick, intervalMs);
    const onVis = () => document.visibilityState === "visible" && tick();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stopped = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [initial.serverNow, intervalMs]);
  return { state, offset, online };
}

/** Re-render every `ms` (for countdowns). */
export function useNow(ms = 250) {
  const [, set] = useState(0);
  useEffect(() => {
    const id = setInterval(() => set((x) => x + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
}
