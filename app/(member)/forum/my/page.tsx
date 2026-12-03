import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/components/forum/StatusBadge";
import { AppPageHeader } from "@/components/member/AppPageHeader";
import { features } from "@/lib/features";
import { canEdit, getCurrentEdition, listMySubmissions } from "@/lib/server/forum";
import { requireUser } from "@/lib/server/session";

export const metadata: Metadata = { title: "My Research Forum", robots: { index: false } };
export const dynamic = "force-dynamic";

const fmt = (d: Date | null) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "");

export default async function MyForumPage() {
  if (!features.accounts) notFound();
  const user = await requireUser("/forum/my");
  const [subs, current] = await Promise.all([listMySubmissions(user.id), getCurrentEdition()]);
  const hasCurrent = subs.some((s) => s.edition_id === current.id);

  return (
    <>
      <div className="mx-auto w-full max-w-6xl px-4 pb-8 pt-8 md:px-8 md:pt-10">
      <AppPageHeader icon="doc" crumb={{ href: "/dashboard/forum", label: "Research Forum" }} title="My Research Forum">
        Your registrations and submissions, with their review status.
      </AppPageHeader>
      </div>
      <section className="mx-auto w-full max-w-6xl px-4 pb-16 md:px-8">
        <div className="max-w-4xl">
          {subs.length === 0 ? (
            <div className="border-y border-cream-300 py-10">
              <p className="font-serif text-h3 text-navy">You have not registered for a Research Forum yet.</p>
              <p className="mt-2 max-w-measure text-ink-soft">
                When you register for an edition, your submission and its status will appear here.
              </p>
              <Link href="/dashboard/forum" className="btn btn-primary mt-6">
                See the {current.name}
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-cream-300 border-y-2 border-navy">
              {subs.map((s) => {
                const editable = canEdit(s, { submissionDeadline: s.submission_deadline ? new Date(s.submission_deadline).toISOString() : null, submissionsOpen: s.submissions_open });
                return (
                  <li key={s.id} className="py-7">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="dateline">{s.edition_name}</p>
                      <StatusBadge status={s.status} />
                    </div>
                    <h2 className="mt-2 font-serif text-h3 text-navy">{s.title || "Untitled draft"}</h2>
                    <p className="mt-1 text-sm text-ink-muted">
                      {s.submitted_at ? `Submitted ${fmt(s.submitted_at)}` : `Last saved ${fmt(s.updated_at)}`}
                      {s.category ? ` · ${s.category}` : ""}
                    </p>
                    {s.feedback && (
                      <div className="mt-4 border-l-4 border-turquoise bg-paper px-4 py-3">
                        <p className="dateline">Feedback</p>
                        <p className="mt-1 whitespace-pre-line text-ink">{s.feedback}</p>
                      </div>
                    )}
                    <div className="mt-4 flex flex-wrap gap-5 text-sm font-medium">
                      {s.file_id && (
                        <a href={`/media/${s.file_id}`} className="link">
                          Download your file
                        </a>
                      )}
                      {editable && s.edition_id === current.id && (
                        <Link href="/forum/submit" className="link">
                          {s.status === "draft" ? "Continue and submit" : "Edit submission"}
                        </Link>
                      )}
                      {!editable && <span className="text-ink-muted">Locked for editing</span>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {subs.length > 0 && !hasCurrent && current.submissionsOpen && (
            <Link href="/forum/submit" className="btn btn-primary mt-8">
              Register for the {current.name}
            </Link>
          )}
        </div>
      </section>
    </>
  );
}
