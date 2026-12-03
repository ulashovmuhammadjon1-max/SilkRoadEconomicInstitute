import type { SubmissionStatus } from "@/lib/server/forum";

const LABEL: Record<SubmissionStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  under_review: "Under review",
  revision_requested: "Revision requested",
  accepted: "Accepted",
  rejected: "Rejected",
};
const TONE: Record<SubmissionStatus, string> = {
  draft: "border-cream-400 text-ink-soft",
  submitted: "border-navy text-navy",
  under_review: "border-turquoise-ink text-turquoise-ink",
  revision_requested: "border-gold text-navy bg-gold/10",
  accepted: "border-turquoise-ink bg-turquoise/15 text-navy",
  rejected: "border-rust text-rust",
};

export function StatusBadge({ status }: { status: SubmissionStatus }) {
  return <span className={`inline-flex items-center border px-2.5 py-0.5 font-mono text-[0.7rem] uppercase tracking-[0.12em] ${TONE[status]}`}>{LABEL[status]}</span>;
}
