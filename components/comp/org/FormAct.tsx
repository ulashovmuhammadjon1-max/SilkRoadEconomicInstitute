"use client";

import { useActionState, type ReactNode } from "react";

type R = { ok: boolean; message?: string };

/** A form bound to a server action, with inline success/error feedback. */
export function FormAct({ action, children, submit, className = "", encType }: { action: (s: R, f: FormData) => Promise<R>; children: ReactNode; submit: string; className?: string; encType?: "multipart/form-data" }) {
  const [state, act, pending] = useActionState<R, FormData>(action, { ok: true });
  return (
    <form action={act} className={className} encType={encType}>
      {children}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="pop-btn pop-btn-ink min-h-11 px-5 text-sm !shadow-none">
          {pending ? "Saving…" : submit}
        </button>
        {state.message && (
          <p role={state.ok ? "status" : "alert"} className={`text-sm font-semibold ${state.ok ? "text-pop-teal-ink" : "text-pop-coral-ink"}`}>
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}

export function Field({ label, name, defaultValue, textarea, rows = 3, type = "text", hint, required, maxLength }: { label: string; name: string; defaultValue?: string | number; textarea?: boolean; rows?: number; type?: string; hint?: string; required?: boolean; maxLength?: number }) {
  const id = `f-${name}-${Math.random().toString(36).slice(2, 7)}`;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-bold">
        {label}
      </label>
      {hint && <p className="mb-1.5 text-xs text-pop-muted">{hint}</p>}
      {textarea ? (
        <textarea id={id} name={name} defaultValue={defaultValue} rows={rows} required={required} maxLength={maxLength} className="pop-input py-3" />
      ) : (
        <input id={id} name={name} type={type} defaultValue={defaultValue} required={required} maxLength={maxLength} className="pop-input" />
      )}
    </div>
  );
}
