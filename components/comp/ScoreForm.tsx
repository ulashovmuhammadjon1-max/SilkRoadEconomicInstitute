"use client";

import { useActionState, useState } from "react";
import { saveScore } from "@/app/competition/judge/actions";

type R = { ok: boolean; message?: string };

export type ScoreCriterion = { key: string; label: string; max: number };

export function ScoreForm({ teamId, round, initial, locked, criteria: all }: { teamId: string; round: number; initial: Record<string, number | string> | null; locked: boolean; criteria: ScoreCriterion[] }) {
  const CRITERIA = all.filter((c) => c.max > 0);
  const maxTotal = CRITERIA.reduce((s, c) => s + c.max, 0);
  const [vals, setVals] = useState<Record<string, string>>(() => Object.fromEntries(CRITERIA.map((c) => [c.key, initial ? String(initial[c.key]) : ""])));
  const [state, act, pending] = useActionState<R, FormData>(saveScore, { ok: true });
  const total = CRITERIA.reduce((s, c) => s + (Number(vals[c.key]) || 0), 0);
  return (
    <form action={act} className="space-y-5">
      <input type="hidden" name="team" value={teamId} />
      <input type="hidden" name="round" value={round} />
      {CRITERIA.map((c) => {
        const v = Number(vals[c.key]) || 0;
        return (
          <div key={c.key}>
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor={`sc-${c.key}`} className="font-bold">
                {c.label}
              </label>
              <span className="text-sm font-semibold text-pop-muted">max {c.max}</span>
            </div>
            <div className="mt-2 flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={c.max}
                value={v}
                disabled={locked}
                onChange={(e) => setVals((s) => ({ ...s, [c.key]: e.target.value }))}
                className="flex-1 accent-pop-orange"
                aria-label={`${c.label} slider`}
              />
              <input
                id={`sc-${c.key}`}
                name={c.key}
                type="number"
                min={0}
                max={c.max}
                step={1}
                required
                value={vals[c.key]}
                disabled={locked}
                onChange={(e) => setVals((s) => ({ ...s, [c.key]: e.target.value }))}
                className="pop-input w-24 text-center font-mono text-lg font-bold"
              />
            </div>
          </div>
        );
      })}
      <div>
        <label htmlFor="sc-comments" className="mb-1.5 block font-bold">
          Private comments <span className="font-normal text-pop-muted">(never shown to teams)</span>
        </label>
        <textarea id="sc-comments" name="comments" rows={4} maxLength={4000} defaultValue={String(initial?.comments ?? "")} disabled={locked} className="pop-input py-3" />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-pop-ink p-5 text-white">
        <p className="text-lg font-bold">
          Total <span className="ml-2 font-mono text-4xl tabular-nums text-pop-orange">{total}</span> / {maxTotal}
        </p>
        <button type="submit" disabled={locked || pending} className="pop-btn pop-btn-orange">
          {pending ? "Saving…" : initial ? "Update score" : "Save score"}
        </button>
      </div>
      {state.message && (
        <p role={state.ok ? "status" : "alert"} className={`font-semibold ${state.ok ? "text-pop-teal-ink" : "text-pop-coral-ink"}`}>
          {state.message}
        </p>
      )}
    </form>
  );
}
