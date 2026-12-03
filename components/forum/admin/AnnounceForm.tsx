"use client";

import { useActionState } from "react";
import { announceToParticipants, type AdminFormState } from "@/app/admin/forum/actions";

const input = "block w-full min-h-11 border border-cream-400 bg-cream-50 px-3 text-sm text-ink outline-none focus:border-navy";

export function AnnounceForm({ editionId }: { editionId: number }) {
  const [state, action, pending] = useActionState<AdminFormState, FormData>(announceToParticipants, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="edition_id" value={editionId} />
      {state.message && (
        <p role={state.ok ? "status" : "alert"} className={`text-sm ${state.ok ? "text-navy" : "text-rust"}`}>
          {state.message}
        </p>
      )}
      <label className="block space-y-1.5">
        <span className="block text-sm font-medium text-navy">Title</span>
        <input name="title" required maxLength={160} className={input} />
      </label>
      <label className="block space-y-1.5">
        <span className="block text-sm font-medium text-navy">Message</span>
        <textarea name="body" rows={3} maxLength={2000} className={`${input} py-2`} />
      </label>
      <button type="submit" disabled={pending} className="btn btn-ghost">
        {pending ? "Sending…" : "Notify participants"}
      </button>
    </form>
  );
}
