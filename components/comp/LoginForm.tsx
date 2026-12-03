"use client";

import { useActionState } from "react";

type R = { ok: boolean; message?: string };

export function LoginForm({ action, fields, submit }: { action: (s: R, f: FormData) => Promise<R>; fields: { name: string; label: string; type?: string; autoComplete?: string }[]; submit: string }) {
  const [state, act, pending] = useActionState<R, FormData>(action, { ok: true });
  return (
    <form action={act} className="mt-6 space-y-4">
      {fields.map((f) => (
        <div key={f.name}>
          <label htmlFor={f.name} className="mb-1.5 block font-bold">
            {f.label}
          </label>
          <input id={f.name} name={f.name} type={f.type ?? "text"} autoComplete={f.autoComplete} required className="pop-input" aria-invalid={!state.ok || undefined} aria-describedby={!state.ok ? "login-err" : undefined} />
        </div>
      ))}
      {!state.ok && (
        <p id="login-err" role="alert" className="font-semibold text-pop-coral-ink">
          {state.message}
        </p>
      )}
      <button type="submit" disabled={pending} className="pop-btn pop-btn-ink w-full justify-center">
        {pending ? "Signing in…" : submit}
      </button>
    </form>
  );
}
