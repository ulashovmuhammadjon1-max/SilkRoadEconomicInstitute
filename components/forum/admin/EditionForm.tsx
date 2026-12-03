"use client";

import { useActionState } from "react";
import { saveEdition, type AdminFormState } from "@/app/admin/forum/actions";
import type { Edition } from "@/lib/server/forum";

const input = "block w-full min-h-11 border border-cream-400 bg-cream-50 px-3 text-sm text-ink outline-none focus:border-navy";
const area = `${input} py-2`;

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-sm font-medium text-navy">{label}</span>
      {hint && <span className="block text-xs text-ink-muted">{hint}</span>}
      {children}
    </label>
  );
}

export function EditionForm({ edition }: { edition?: Edition }) {
  const [state, action, pending] = useActionState<AdminFormState, FormData>(saveEdition, {});
  const e = edition;
  const faqText = (e?.faq ?? []).map((f) => `Q: ${f.q}\nA: ${f.a}`).join("\n");
  const deadline = e?.submissionDeadline ? e.submissionDeadline.slice(0, 16) : "";
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="id" value={e?.id ?? ""} />
      {state.message && (
        <p role={state.ok ? "status" : "alert"} className={`border-l-4 px-3 py-2 text-sm ${state.ok ? "border-turquoise text-navy" : "border-rust text-rust"}`}>
          {state.message}
        </p>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <Row label="Name">
          <input name="name" required defaultValue={e?.name} className={input} />
        </Row>
        <Row label="Address (slug)" hint="e.g. summer-2027">
          <input name="slug" required defaultValue={e?.slug} pattern="[a-z0-9-]{2,60}" className={input} />
        </Row>
        <Row label="Season">
          <input name="season" defaultValue={e?.season} className={input} />
        </Row>
        <Row label="Edition label" hint="e.g. Second edition">
          <input name="edition_label" defaultValue={e?.editionLabel} className={input} />
        </Row>
      </div>
      <Row label="Theme">
        <input name="theme" defaultValue={e?.theme} className={input} />
      </Row>
      <Row label="Introduction">
        <textarea name="intro" rows={3} defaultValue={e?.intro} className={area} />
      </Row>
      <div className="grid gap-5 sm:grid-cols-2">
        <Row label="Dates (as shown)" hint="e.g. December 12–14, 2026">
          <input name="dates_text" defaultValue={e?.datesText} className={input} />
        </Row>
        <Row label="Submission deadline (UTC)" hint="Leave empty if not decided">
          <input name="submission_deadline" type="datetime-local" defaultValue={deadline} className={input} />
        </Row>
        <Row label="First day">
          <input name="starts_on" type="date" defaultValue={e?.startsOn ?? ""} className={input} />
        </Row>
        <Row label="Last day">
          <input name="ends_on" type="date" defaultValue={e?.endsOn ?? ""} className={input} />
        </Row>
      </div>
      <Row label="Eligibility">
        <textarea name="eligibility" rows={2} defaultValue={e?.eligibility} className={area} />
      </Row>
      <Row label="Format">
        <textarea name="format" rows={2} defaultValue={e?.format} className={area} />
      </Row>
      <Row label="How to submit (instructions)">
        <textarea name="instructions" rows={3} defaultValue={e?.instructions} className={area} />
      </Row>
      <Row label="Steps / requirements" hint="One per line. “Title: text” shows as a step with a title.">
        <textarea name="requirements" rows={4} defaultValue={e?.requirements} className={area} />
      </Row>
      <div className="grid gap-5 sm:grid-cols-2">
        <Row label="Themes" hint="One per line">
          <textarea name="themes" rows={6} defaultValue={(e?.themes ?? []).join("\n")} className={area} />
        </Row>
        <Row label="Submission categories" hint="One per line. Participants choose one.">
          <textarea name="categories" rows={6} defaultValue={(e?.categories ?? []).join("\n")} className={area} />
        </Row>
      </div>
      <Row label="FAQ" hint="Lines starting with “Q:” and “A:”. Leave empty to show the standard FAQ.">
        <textarea name="faq" rows={6} defaultValue={faqText} className={area} />
      </Row>
      <Row label="Archive summary" hint="Shown on the archive page after the edition.">
        <textarea name="summary" rows={3} defaultValue={e?.summary} className={area} />
      </Row>
      <div className="grid items-end gap-5 sm:grid-cols-3">
        <Row label="Status">
          <select name="status" defaultValue={e?.status ?? "upcoming"} className={input}>
            <option value="draft">Draft (hidden)</option>
            <option value="upcoming">Upcoming</option>
            <option value="open">Open</option>
            <option value="closed">Closed</option>
            <option value="archived">Archived</option>
          </select>
        </Row>
        <label className="flex min-h-11 items-center gap-2 text-sm text-navy">
          <input type="checkbox" name="submissions_open" defaultChecked={e?.submissionsOpen} /> Submissions open on the site
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm text-navy">
          <input type="checkbox" name="is_current" defaultChecked={e?.isCurrent} /> Current edition (shown on /forum)
        </label>
      </div>
      <button type="submit" disabled={pending} className="btn btn-primary">
        {pending ? "Saving…" : e ? "Save edition" : "Create edition"}
      </button>
    </form>
  );
}
