import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { getEdition } from "@/lib/server/forum";

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const e = await getEdition((await params).slug);
  return e ? { title: e.name, alternates: { canonical: `/forum/editions/${e.slug}` } } : {};
}

/** Archive page of one Research Forum edition. Shows only what the institute recorded for it. */
export default async function EditionPage({ params }: { params: Promise<{ slug: string }> }) {
  const e = await getEdition((await params).slug);
  if (!e) notFound();
  if (e.isCurrent) {
    return (
      <section className="page py-24">
        <p className="text-ink-soft">
          This is the current edition.{" "}
          <Link href="/forum" className="link">
            See the Research Forum page
          </Link>
          .
        </p>
      </section>
    );
  }
  return (
    <>
      <PageHeader section="06" eyebrow={[e.season, e.editionLabel].filter(Boolean).join(" · ") || "Past edition"} title={e.name}>
        {e.datesText}
      </PageHeader>
      <section className="page space-y-10 pb-24">
        {e.summary ? <p className="max-w-measure text-lead text-ink">{e.summary}</p> : <p className="text-ink-soft">A summary of this edition has not been published.</p>}
        {e.theme && (
          <p className="text-ink-soft">
            <span className="font-medium text-navy">Theme:</span> {e.theme}
          </p>
        )}
        {e.themes.length > 0 && (
          <div>
            <h2 className="dateline">Themes</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {e.themes.map((t) => (
                <li key={t} className="border border-cream-400 px-3 py-1 text-sm text-navy">
                  {t}
                </li>
              ))}
            </ul>
          </div>
        )}
        <Link href="/forum" className="link inline-block">
          Back to the Research Forum
        </Link>
      </section>
    </>
  );
}
