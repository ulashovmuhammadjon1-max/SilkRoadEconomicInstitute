const TONE: Record<string, string> = {
  "Registration open": "border-turquoise text-turquoise-ink",
  "Submissions open": "border-turquoise text-turquoise-ink",
  "In progress": "border-coral text-coral-ink",
  Upcoming: "border-navy-300 text-navy-700",
  "Registration closed": "border-cream-400 text-ink-muted",
  Completed: "border-cream-400 text-ink-muted",
};

/** Small square-cornered status label used across member pages. */
export function StatusTag({ status }: { status: string }) {
  return <span className={`inline-block border px-2 py-0.5 font-mono text-[0.68rem] uppercase tracking-[0.08em] ${TONE[status] ?? "border-cream-400 text-ink-soft"}`}>{status}</span>;
}

export const FORUM_STATUS: Record<string, string> = {
  draft: "Draft",
  submitted: "Submitted",
  under_review: "Under review",
  revision_requested: "Revision requested",
  accepted: "Accepted",
  rejected: "Rejected",
};

export const TEAM_STATUS: Record<string, string> = {
  registered: "Registered",
  pending: "Awaiting approval",
  waitlist: "Waiting list",
  rejected: "Not accepted",
};
