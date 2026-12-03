"use client";

import { useActionState } from "react";
import { reviewSubmission, type AdminFormState } from "@/app/admin/forum/actions";

const input = "block w-full min-h-11 border border-cream-400 bg-cream-50 px-3 text-sm text-ink outline-none focus:border-navy";

export function ReviewForm({ id, status, feedback, reopened }: { id: string; status: string; feedback: string; reopened: boolean }) {
  const [state, action, pending] = useActionState<AdminFormState, FormData>(reviewSubmission, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      {state.message && (
        <p role={state.ok ? "status" : "alert"} className={`border-l-4 px-3 py-2 text-sm ${state.ok ? "border-turquoise text-navy" : "border-rust text-rust"}`}>
          {state.message}
        </p>
      )}
      <label className="block space-y-1.5">
        <span className="block text-sm font-medium text-navy">Status</span>
        <select name="status" defaultValue={status === "draft" ? "" : status} className={input} required>
          <option value="" disabled>
            Choose a status
          </option>
          <option value="submitted">Submitted</option>
          <option value="under_review">Under review</option>
          <option value="revision_requested">Revision requested</option>
          <option value="accepted">Accepted</option>
          <option value="rejected">Rejected</option>
        </select>
      </label>
      <label className="block space-y-1.5">
        <span className="block text-sm font-medium text-navy">Feedback to the participant</span>
        <textarea name="feedback" rows={5} defaultValue={feedback} className={`${input} py-2`} />
      </label>
      <label className="flex items-center gap-2 text-sm text-navy">
        <input type="checkbox" name="reopened" defaultChecked={reopened} /> Reopen for edits (even after the deadline)
      </label>
      <button type="submit" disabled={pending} className="btn btn-primary">
        {pending ? "Saving…" : "Save review"}
      </button>
    </form>
  );
}
