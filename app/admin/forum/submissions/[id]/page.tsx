import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReviewForm } from "@/components/forum/admin/ReviewForm";
import { StatusBadge } from "@/components/forum/StatusBadge";
import { requireAdmin } from "@/lib/server/admin-auth";
import { query } from "@/lib/server/db";
import type { Submission } from "@/lib/server/forum";

export const metadata: Metadata = { title: "Review submission · Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function SubmissionPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = (await params).id;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const rows = await query<Submission & { email: string; edition_name: string }>(
    `select s.*, m.filename as file_name, u.email, e.name as edition_name
     from forum_submissions s join "user" u on u.id = s.user_id join forum_editions e on e.id = s.edition_id
     left join media m on m.id = s.file_id where s.id = $1`,
    [id],
  );
  const s = rows[0];
  if (!s) notFound();
  const facts: [string, string][] = [
    ["Author", s.author_name],
    ["Co-authors", s.co_authors],
    ["Institution", s.institution],
    ["Email", s.email],
    ["Category", s.category],
    ["Submitted", s.submitted_at ? new Date(s.submitted_at).toISOString().replace("T", " ").slice(0, 16) + " UTC" : "Not yet (draft)"],
  ];
  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_22rem]">
      <article className="space-y-6">
        <Link href={`/admin/forum/submissions?edition=${s.edition_id}`} className="link text-sm">
          ← Submissions
        </Link>
        <p className="dateline">{s.edition_name}</p>
        <h1 className="font-serif text-h2 text-navy">{s.title || "Untitled draft"}</h1>
        <StatusBadge status={s.status} />
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt className="text-ink-muted">{k}</dt>
              <dd className="text-ink">{v || "—"}</dd>
            </div>
          ))}
        </dl>
        <section>
          <h2 className="dateline">Abstract</h2>
          <p className="mt-2 whitespace-pre-line text-ink">{s.abstract || "—"}</p>
        </section>
        {s.extra && (
          <section>
            <h2 className="dateline">Additional information</h2>
            <p className="mt-2 whitespace-pre-line text-ink">{s.extra}</p>
          </section>
        )}
        {s.file_id && (
          <a href={`/media/${s.file_id}`} className="btn btn-ghost">
            Download paper ({s.file_name})
          </a>
        )}
      </article>
      <aside className="border-t-2 border-navy pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
        <h2 className="mb-4 font-serif text-h3 text-navy">Review</h2>
        <ReviewForm id={s.id} status={s.status} feedback={s.feedback} reopened={s.reopened} />
      </aside>
    </div>
  );
}
