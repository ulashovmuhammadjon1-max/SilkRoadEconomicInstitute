import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SubmissionForm } from "@/components/forum/SubmissionForm";
import { StatusBadge } from "@/components/forum/StatusBadge";
import { AppPageHeader } from "@/components/member/AppPageHeader";
import { features } from "@/lib/features";
import { canEdit, deadlinePassed, formatDeadline, getCurrentEdition, getMySubmission } from "@/lib/server/forum";
import { getProfile, getUser } from "@/lib/server/session";

export const metadata: Metadata = { title: "Submit your research", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function SubmitPage() {
  if (!features.accounts) notFound();
  const user = await getUser();
  if (!user) redirect("/signup?next=/forum/submit");
  const edition = await getCurrentEdition();
  const [profile, submission] = await Promise.all([getProfile(user.id), edition.id ? getMySubmission(user.id, edition.id) : null]);
  const editable = edition.id !== null && canEdit(submission, edition);

  return (
    <>
      <div className="mx-auto w-full max-w-6xl px-4 pb-8 pt-8 md:px-8 md:pt-10">
      <AppPageHeader icon="forum" crumb={{ href: "/dashboard/forum", label: "Research Forum" }} title={`Submit to the ${edition.name}`}>
        {edition.submissionDeadline
          ? `Deadline: ${formatDeadline(edition.submissionDeadline)}.`
          : "The submission deadline will be announced."}{" "}
        You can save a draft and come back before you submit.
      </AppPageHeader>
      </div>
      <section className="mx-auto w-full max-w-6xl px-4 pb-16 md:px-8">
        <div className="max-w-3xl">
          {submission && (
            <p className="mb-6 flex flex-wrap items-center gap-3 text-ink-soft">
              Status: <StatusBadge status={submission.status} />
              <Link href="/forum/my" className="link text-sm">
                My Research Forum
              </Link>
            </p>
          )}
          {submission?.feedback && (
            <div className="mb-8 border-l-4 border-turquoise bg-paper px-5 py-4">
              <p className="dateline">Feedback from the reviewers</p>
              <p className="mt-2 whitespace-pre-line text-ink">{submission.feedback}</p>
            </div>
          )}
          {editable ? (
            <SubmissionForm
              categories={edition.categories}
              initial={{
                title: submission?.title ?? "",
                abstract: submission?.abstract ?? "",
                category: submission?.category ?? "",
                author_name: submission?.author_name || profile?.full_name || user.name || "",
                co_authors: submission?.co_authors ?? "",
                institution: submission?.institution || profile?.institution || "",
                extra: submission?.extra ?? "",
                fileName: submission?.file_name ?? null,
                fileId: submission?.file_id ?? null,
                status: submission?.status ?? "draft",
              }}
            />
          ) : submission ? (
            <div className="space-y-4 border-t-2 border-navy pt-6">
              <p className="text-ink-soft">This submission is locked. Contact the institute if you need to change it.</p>
              <h2 className="font-serif text-h3 text-navy">{submission.title || "Untitled"}</h2>
              <p className="whitespace-pre-line text-ink">{submission.abstract}</p>
              {submission.file_id && (
                <a href={`/media/${submission.file_id}`} className="link text-sm">
                  Download your file ({submission.file_name})
                </a>
              )}
            </div>
          ) : (
            <div className="border-y border-cream-300 py-8 text-ink-soft">
              <p>
                {deadlinePassed(edition) ? "The submission deadline for this edition has passed." : "Submissions for this edition are not open on the site yet."}
              </p>
              <Link href="/dashboard/forum" className="link mt-3 inline-block">
                Back to the Research Forum
              </Link>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
