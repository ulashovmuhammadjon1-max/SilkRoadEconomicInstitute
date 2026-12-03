import type { Metadata } from "next";
import Link from "next/link";
import { AnnounceForm } from "@/components/forum/admin/AnnounceForm";
import { EditionForm } from "@/components/forum/admin/EditionForm";
import { requireAdmin } from "@/lib/server/admin-auth";
import { EDITION_STATUS_LABEL, listAllEditions } from "@/lib/server/forum";
import { toggleSubmissions } from "./actions";

export const metadata: Metadata = { title: "Research Forum · Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminForumPage() {
  await requireAdmin();
  const editions = await listAllEditions();
  const current = editions.find((e) => e.isCurrent);
  return (
    <div className="space-y-12">
      <header>
        <h1 className="font-serif text-h2 text-navy">Research Forum</h1>
        <p className="mt-1 text-ink-soft">Editions, submissions and announcements to participants.</p>
      </header>

      <section aria-labelledby="editions">
        <h2 id="editions" className="dateline mb-3">Editions</h2>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Editions table">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b-2 border-navy">
                <th className="py-2 pr-3 font-medium">Edition</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 pr-3 font-medium">Submissions</th>
                <th className="py-2 pr-3 font-medium">Site submissions</th>
                <th className="py-2 font-medium">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {editions.map((e) => (
                <tr key={e.id} className="border-b border-cream-300 align-middle">
                  <td className="py-3 pr-3">
                    <span className="font-medium text-navy">{e.name}</span>
                    {e.isCurrent && <span className="ml-2 border border-turquoise-ink px-1.5 text-[0.7rem] uppercase text-turquoise-ink">Current</span>}
                    <span className="block text-xs text-ink-muted">{e.datesText}</span>
                  </td>
                  <td className="py-3 pr-3">{EDITION_STATUS_LABEL[e.status]}</td>
                  <td className="py-3 pr-3">
                    <Link href={`/admin/forum/submissions?edition=${e.id}`} className="link">
                      {e.submissionCount} submitted
                    </Link>
                  </td>
                  <td className="py-3 pr-3">
                    <form action={toggleSubmissions}>
                      <input type="hidden" name="id" value={e.id ?? ""} />
                      <input type="hidden" name="open" value={e.submissionsOpen ? "0" : "1"} />
                      <button type="submit" className="min-h-9 border border-navy px-3 text-xs text-navy hover:bg-navy hover:text-cream">
                        {e.submissionsOpen ? "Close submissions" : "Open submissions"}
                      </button>
                    </form>
                  </td>
                  <td className="py-3">
                    <Link href={`/admin/forum/editions/${e.id}`} className="link">
                      Edit
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {current?.id && (
        <section aria-labelledby="announce" className="max-w-2xl">
          <h2 id="announce" className="dateline mb-3">Announcement to {current.name} participants</h2>
          <p className="mb-4 text-sm text-ink-soft">Sent as a notification to everyone registered for the current edition (respecting their event preferences).</p>
          <AnnounceForm editionId={current.id} />
        </section>
      )}

      <section aria-labelledby="new" className="max-w-3xl">
        <details>
          <summary id="new" className="cursor-pointer font-serif text-h3 text-navy">Create a new edition</summary>
          <div className="mt-6">
            <EditionForm />
          </div>
        </details>
      </section>
    </div>
  );
}
