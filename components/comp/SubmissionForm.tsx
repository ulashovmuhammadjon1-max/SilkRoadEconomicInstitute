"use client";

import { useState, useTransition } from "react";
import { submitSolution } from "@/app/competition/actions";
import { SUBMISSION_FIELDS } from "@/lib/comp/ui";

type Sub = Record<string, string> & { submitted_at?: string };

/** Team leader's final recommendation. Pre-fills from the workspace; can be updated until submissions close. */
export function SubmissionForm({ round, workspace, existing, open, isLeader, submitted = false }: { round: number; workspace: Record<string, string>; existing: Sub | null; open: boolean; isLeader: boolean; submitted?: boolean }) {
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(SUBMISSION_FIELDS.map((f) => [f.key, existing?.[f.key] ?? ""])));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(existing ? { ok: true, text: "Your recommendation is submitted." } : null);
  const [pending, start] = useTransition();

  if (!isLeader) {
    return (
      <div className="rounded-3xl bg-pop-cream p-5">
        <p className="font-extrabold">Final recommendation</p>
        <p className="mt-1 text-pop-muted">{existing || submitted ? "Your team leader has submitted the recommendation. ✓" : "Your team leader submits the final recommendation and presents it to the judges."}</p>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await submitSolution(round, v);
          setErrors(r.errors ?? {});
          setMsg(r.ok ? { ok: true, text: r.message ?? "Submitted." } : r.message ? { ok: false, text: r.message } : null);
        });
      }}
      className="space-y-4"
      noValidate
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-2xl font-black">Final recommendation</p>
        <button
          type="button"
          onClick={() => setV(Object.fromEntries(SUBMISSION_FIELDS.map((f) => [f.key, workspace[f.from] ?? ""])))}
          disabled={!open}
          className="pop-btn pop-btn-ghost min-h-10 px-4 text-sm"
        >
          Copy from workspace
        </button>
      </div>
      {SUBMISSION_FIELDS.map((f) => (
        <div key={f.key}>
          <label htmlFor={`sub-${f.key}`} className="mb-1.5 block font-bold">
            {f.label}
          </label>
          <textarea
            id={`sub-${f.key}`}
            value={v[f.key]}
            onChange={(e) => setV((s) => ({ ...s, [f.key]: e.target.value }))}
            disabled={!open}
            rows={3}
            maxLength={4000}
            aria-invalid={Boolean(errors[f.key]) || undefined}
            aria-describedby={errors[f.key] ? `sub-${f.key}-err` : undefined}
            className="pop-input min-h-24 py-3"
          />
          {errors[f.key] && (
            <p id={`sub-${f.key}-err`} className="mt-1 text-sm font-semibold text-pop-coral-ink">
              {errors[f.key]}
            </p>
          )}
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={!open || pending} className="pop-btn pop-btn-orange">
          {pending ? "Submitting…" : existing ? "Update submission" : "Submit recommendation"}
        </button>
        <p role="status" className={`font-semibold ${msg?.ok ? "text-pop-teal-ink" : "text-pop-coral-ink"}`}>
          {!open ? "Submissions are closed." : msg?.text}
        </p>
      </div>
    </form>
  );
}
