"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { WORKSPACE_FIELDS, type WorkspaceKey } from "@/lib/comp/ui";

type Updated = Record<string, { at: string; by: string }>;

/**
 * Shared team workspace. Each section autosaves ~0.7s after typing stops and
 * pulls teammates' changes every 2s. A section you are editing is never
 * overwritten while you type (last write wins per section).
 */
export function Workspace({ round, me, onFieldsChange }: { round: number; me: string; onFieldsChange?: (f: Record<string, string>) => void }) {
  const [fields, setFields] = useState<Record<string, string>>({});
  const [updated, setUpdated] = useState<Updated>({});
  const [editable, setEditable] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState<Record<string, "saving" | "saved" | "error">>({});
  const [error, setError] = useState<string | null>(null);
  const focused = useRef<string | null>(null);
  const dirty = useRef<Set<string>>(new Set());
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const latest = useRef<Record<string, string>>({});

  const pull = useCallback(async () => {
    try {
      const r = await fetch(`/api/competition/workspace?round=${round}`, { cache: "no-store" });
      if (!r.ok) return;
      const d = (await r.json()) as { fields: Record<string, string>; updated: Updated; editable: boolean };
      setEditable(d.editable);
      setUpdated(d.updated);
      setFields((cur) => {
        const next = { ...cur };
        for (const f of WORKSPACE_FIELDS) {
          if (focused.current === f.key || dirty.current.has(f.key)) continue;
          next[f.key] = d.fields[f.key] ?? "";
        }
        latest.current = next;
        return next;
      });
      setLoaded(true);
    } catch {}
  }, [round]);

  useEffect(() => {
    pull();
    const id = setInterval(pull, 2000);
    return () => clearInterval(id);
  }, [pull]);

  useEffect(() => onFieldsChange?.(fields), [fields, onFieldsChange]);

  const save = async (key: string) => {
    const value = latest.current[key] ?? "";
    setSaving((s) => ({ ...s, [key]: "saving" }));
    try {
      const r = await fetch("/api/competition/workspace", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ round, field: key, value }),
      });
      if (r.ok) {
        if ((latest.current[key] ?? "") === value) dirty.current.delete(key);
        setSaving((s) => ({ ...s, [key]: "saved" }));
        setError(null);
      } else {
        const d = await r.json().catch(() => ({}));
        setSaving((s) => ({ ...s, [key]: "error" }));
        setError(d.error ?? "Couldn't save. Retrying…");
        if (r.status === 409) setEditable(false);
      }
    } catch {
      setSaving((s) => ({ ...s, [key]: "error" }));
      setError("You're offline. Changes will save when you reconnect.");
      timers.current[key] = setTimeout(() => save(key), 3000);
    }
  };

  const onChange = (key: WorkspaceKey, value: string) => {
    dirty.current.add(key);
    latest.current = { ...latest.current, [key]: value };
    setFields((f) => ({ ...f, [key]: value }));
    clearTimeout(timers.current[key]);
    timers.current[key] = setTimeout(() => save(key), 700);
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="pop-label">Team workspace · shared live with your teammates</p>
        <p className="text-xs font-semibold text-pop-muted" aria-live="polite">
          {!loaded ? "Loading…" : editable ? "Autosaving" : "Editing is closed"}
        </p>
      </div>
      {error && (
        <p role="alert" className="mt-3 rounded-2xl bg-pop-coral/15 p-3 text-sm font-semibold text-pop-coral-ink">
          {error}
        </p>
      )}
      <div className="mt-4 grid gap-4">
        {WORKSPACE_FIELDS.map((f, i) => {
          const u = updated[f.key];
          const st = saving[f.key];
          return (
            <div key={f.key} className="rounded-3xl border-2 border-pop-line bg-pop-paper p-4 focus-within:border-pop-ink">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <label htmlFor={`ws-${f.key}`} className="font-extrabold">
                  <span className="mr-2 font-mono text-sm text-pop-orange-ink">0{i + 1}</span>
                  {f.label}
                </label>
                <span className="text-xs font-semibold text-pop-muted">
                  {st === "saving" ? "Saving…" : st === "error" ? "Not saved" : u ? `Edited by ${u.by === me ? "you" : u.by}` : ""}
                </span>
              </div>
              <p id={`ws-${f.key}-hint`} className="mt-1 text-sm text-pop-muted">
                {f.hint}
              </p>
              <textarea
                id={`ws-${f.key}`}
                aria-describedby={`ws-${f.key}-hint`}
                value={fields[f.key] ?? ""}
                disabled={!editable}
                onFocus={() => (focused.current = f.key)}
                onBlur={() => (focused.current = null)}
                onChange={(e) => onChange(f.key, e.target.value)}
                rows={3}
                maxLength={6000}
                className="mt-3 block w-full resize-y rounded-2xl bg-pop-cream p-3 text-base leading-relaxed outline-none disabled:opacity-70"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
