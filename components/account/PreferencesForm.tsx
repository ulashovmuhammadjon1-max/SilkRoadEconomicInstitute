"use client";

import { useState, useTransition } from "react";
import { savePreferences } from "@/app/(site)/account/actions";

type Prefs = { notifyEmail: boolean; notifyEvents: boolean; notifyResearch: boolean };

const ROWS: { key: keyof Prefs; label: string; hint: string }[] = [
  { key: "notifyEvents", label: "Events and deadlines", hint: "Forum and competition announcements, schedule changes, deadline reminders and results." },
  { key: "notifyResearch", label: "Research updates", hint: "Reviews of your Research Forum submission and new research from the institute." },
  { key: "notifyEmail", label: "Email me as well", hint: "Copies of important notifications by email, when email delivery is switched on for the site." },
];

export function PreferencesForm({ initial }: { initial: Prefs }) {
  const [v, setV] = useState(initial);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setMsg("");
        start(async () => {
          const r = await savePreferences(v);
          setMsg(r.ok ? "Preferences saved." : "Could not save. Please sign in again.");
        });
      }}
      className="space-y-5"
    >
      {ROWS.map((r) => (
        <label key={r.key} htmlFor={r.key} className="flex items-start gap-3">
          <input id={r.key} type="checkbox" checked={v[r.key]} onChange={(e) => setV((s) => ({ ...s, [r.key]: e.target.checked }))} className="mt-1 h-5 w-5 accent-navy" />
          <span>
            <span className="block text-ui font-medium text-navy">{r.label}</span>
            <span className="block text-sm text-ink-muted">{r.hint}</span>
          </span>
        </label>
      ))}
      <p className="text-sm text-ink-muted">Notifications about your own account and registrations are always shown in your notification centre.</p>
      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className="btn btn-primary disabled:opacity-60">
          {pending ? "Saving…" : "Save preferences"}
        </button>
        <p aria-live="polite" className="text-sm text-ink-soft">{msg}</p>
      </div>
    </form>
  );
}
