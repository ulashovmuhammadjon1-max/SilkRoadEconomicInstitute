"use client";

import { useState, useTransition } from "react";
import { changePassword } from "@/app/(site)/account/actions";
import { Field, inputCls } from "./Field";

export function ChangePassword({ changed = false }: { changed?: boolean }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(changed ? { ok: true, text: "Password changed. Other devices were signed out." } : null);
  const [pending, start] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setMsg(null);
        if (next.length < 8) return setMsg({ ok: false, text: "Use at least 8 characters for the new password." });
        start(async () => {
          const r = await changePassword({ current, next });
          // A new session cookie is issued, so reload the page to show the confirmation.
          if (r.ok) window.location.assign("/account/settings?password=changed#security");
          else setMsg({ ok: false, text: r.error });
        });
      }}
      className="space-y-5"
    >
      <Field id="currentPassword" label="Current password">
        <input id="currentPassword" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className={`${inputCls} max-w-sm`} />
      </Field>
      <Field id="newPassword" label="New password" hint="At least 8 characters.">
        <input id="newPassword" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} className={`${inputCls} max-w-sm`} aria-describedby="newPassword-hint" />
      </Field>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={pending} className="btn btn-primary disabled:opacity-60">
          {pending ? "Changing…" : "Change password"}
        </button>
        {msg && (
          <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-turquoise-ink" : "font-medium text-rust"}`}>
            {msg.text}
          </p>
        )}
      </div>
    </form>
  );
}
