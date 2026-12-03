"use client";

import { useNow } from "./useLive";

type Timer = { state: "idle" | "running" | "paused" | "over"; endsAt: string | null; remainingMs: number };

export function remainingMs(t: Timer, offset: number) {
  if (t.state === "running" && t.endsAt) return Math.max(0, new Date(t.endsAt).getTime() - (Date.now() + offset));
  return t.state === "over" ? 0 : t.remainingMs;
}
export const fmt = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/** Big server-synced countdown with a progress ring. */
export function Countdown({ timer, offset, total, size = "lg" }: { timer: Timer; offset: number; total: number; size?: "lg" | "sm" }) {
  useNow(250);
  const ms = remainingMs(timer, offset);
  const frac = total > 0 ? Math.min(1, ms / total) : 0;
  const low = ms <= 60_000 && timer.state === "running";
  const R = 52, C = 2 * Math.PI * R;
  const color = timer.state === "paused" ? "#A594FF" : low ? "#FF6B5B" : "#FF7A1A";
  if (size === "sm") {
    return (
      <span className="font-mono text-2xl font-bold tabular-nums" aria-live="off">
        {fmt(ms)}
      </span>
    );
  }
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[260px]">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r={R} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="9" />
        <circle cx="60" cy="60" r={R} fill="none" stroke={color} strokeWidth="9" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} style={{ transition: "stroke-dashoffset 250ms linear, stroke 300ms" }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span role="timer" aria-label={`Time left ${fmt(ms)}`} className={`font-mono text-[clamp(2.6rem,9vw,3.6rem)] font-bold tabular-nums ${low ? "text-pop-coral" : "text-white"}`}>
          {fmt(ms)}
        </span>
        <span className="mt-1 text-xs font-bold uppercase tracking-[0.16em] text-white/70">
          {timer.state === "paused" ? "Paused" : timer.state === "over" ? "Time is up" : timer.state === "idle" ? "Not started" : "Remaining"}
        </span>
      </div>
    </div>
  );
}
