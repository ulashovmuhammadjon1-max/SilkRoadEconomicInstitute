"use client";

import { useTransition } from "react";
import { useToast } from "./Toast";

type R = { ok: boolean; message?: string };

/** A button that runs a server action, with optional confirmation and a toast. */
export function Act({ run, label, confirm, variant = "ink", size = "md", disabled, onDone }: { run: () => Promise<R>; label: string; confirm?: string; variant?: "ink" | "orange" | "ghost" | "teal" | "danger"; size?: "sm" | "md"; disabled?: boolean; onDone?: (r: R) => void }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const cls = { ink: "pop-btn-ink !shadow-none", orange: "pop-btn-orange !shadow-none", ghost: "pop-btn-ghost", teal: "pop-btn-teal", danger: "bg-pop-coral-ink text-white" }[variant];
  return (
    <button
      type="button"
      disabled={disabled || pending}
      onClick={() => {
        if (confirm && !window.confirm(confirm)) return;
        start(async () => {
          const r = await run();
          if (r.message) toast(r.message, r.ok);
          onDone?.(r);
        });
      }}
      className={`pop-btn ${cls} ${size === "sm" ? "min-h-10 px-4 text-sm" : "min-h-11 px-5 text-sm"}`}
    >
      {pending ? "…" : label}
    </button>
  );
}
