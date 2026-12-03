import type { Metadata } from "next";
import Link from "next/link";
import { StatusBadge } from "@/components/forum/StatusBadge";
import { requireAdmin } from "@/lib/server/admin-auth";
import { query } from "@/lib/server/db";
import { listAllEditions, SUBMISSION_STATUS_LABEL, type SubmissionStatus } from "@/lib/server/forum";

export const metadata: Metadata = { title: "Forum submissions · Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

const STATUSES = Object.keys(SUBMISSION_STATUS_LABEL) as SubmissionStatus[];

export default async function SubmissionsPage({ searchParams }: { searchParams: Promise<{ edition?: string; status?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const editions = await listAllEditions();
  const editionId = Number(sp.edition) || editions.find((e) => e.isCurrent)?.id || editions[0]?.id || 0;
  const status = STATUSES.includes(sp.status as SubmissionStatus) ? (sp.status as SubmissionStatus) : "";
  const rows = await query<{ id: string; title: string; author_name: string; institution: string; status: SubmissionStatus; submitted_at: Date | null; updated_at: Date; email: string; file_id: string | null }>(
    `select s.id, s.title, s.author_name, s.institution, s.status, s.submitted_at, s.updated_at, u.email, s.file_id
     from forum_submissions s join "user" u on u.id = s.user_id
     where s.edition_id = $1 and ($2 = '' or s.status = $2) order by coalesce(s.submitted_at, s.updated_at) desc`,
    [editionId, status],
  );
  return (
    <div className="space-y-6">
      <Link href="/admin/forum" className="link text-sm">
        ← Research Forum
      </Link>
      <h1 className="font-serif text-h2 text-navy">Submissions</h1>
      <form className="flex flex-wrap items-end gap-3" method="get">
        <label className="space-y-1 text-sm">
          <span className="block font-medium text-navy">Edition</span>
          <select name="edition" defaultValue={String(editionId)} className="min-h-10 border border-cream-400 bg-cream-50 px-2">
            {editions.map((e) => (
              <option key={e.id} value={e.id ?? ""}>
                {e.name}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span className="block font-medium text-navy">Status</span>
          <select name="status" defaultValue={status} className="min-h-10 border border-cream-400 bg-cream-50 px-2">
            <option value="">All</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {SUBMISSION_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <button className="min-h-10 border border-navy px-4 text-sm text-navy">Filter</button>
      </form>
      {rows.length === 0 ? (
        <p className="border-y border-cream-300 py-6 text-ink-soft">No submissions match.</p>
      ) : (
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Submissions table">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b-2 border-navy">
                <th className="py-2 pr-3 font-medium">Title</th>
                <th className="py-2 pr-3 font-medium">Author</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 pr-3 font-medium">Date</th>
                <th className="py-2 font-medium">File</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-cream-300 align-top">
                  <td className="py-3 pr-3">
                    <Link href={`/admin/forum/submissions/${r.id}`} className="link">
                      {r.title || "Untitled draft"}
                    </Link>
                  </td>
                  <td className="py-3 pr-3">
                    {r.author_name}
                    <span className="block text-xs text-ink-muted">{r.institution} · {r.email}</span>
                  </td>
                  <td className="py-3 pr-3">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="py-3 pr-3 text-ink-soft">{new Date(r.submitted_at ?? r.updated_at).toISOString().slice(0, 10)}</td>
                  <td className="py-3">{r.file_id ? <a href={`/media/${r.file_id}`} className="link">Download</a> : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
