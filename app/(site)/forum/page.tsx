import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { TimelineMarker } from "@/components/forum/TimelineMarker";
import { ThemesMap } from "@/components/forum/ThemesMap";
import { Countdown } from "@/components/home/Countdown";
import { MapDefs, MapSvg } from "@/components/map/MapSvg";
import { Glyph } from "@/components/ornaments/Glyph";
import { Waypoint } from "@/components/ornaments/Ornaments";
import { PageHeader } from "@/components/PageHeader";
import { WithPlaceholders } from "@/components/Placeholder";
import { features } from "@/lib/features";
import { site } from "@/lib/site";
import {
  activeAnnouncements,
  deadlinePassed,
  defaultFaq,
  EDITION_STATUS_LABEL,
  formatDeadline,
  getCurrentEdition,
  listPastEditions,
  stepsOf,
} from "@/lib/server/forum";

// Rendered per request so opening or closing submissions shows immediately.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const current = await getCurrentEdition();
  return {
    title: `${current.name}: Call for Papers`,
    description:
      "SREI's seasonal online research forum: students present research on migration and remittances in Central Asia to economics professors. Open to high school and university students from any country.",
    alternates: { canonical: "/forum" },
    openGraph: { url: "/forum" },
  };
}

function SectionHead({ no, title, id }: { no: string; title: string; id: string }) {
  return (
    <div className="grid-12 mb-10">
      <p className="label col-span-12 lg:col-span-2 lg:pt-3">§ {no}</p>
      <h2 id={id} className="col-span-12 font-serif text-h2 text-navy lg:col-span-8" data-reveal="up">
        {title}
      </h2>
    </div>
  );
}

export default async function ForumPage() {
  const [current, pastEditions, notices] = await Promise.all([getCurrentEdition(), listPastEditions(), activeAnnouncements("forum")]);
  const total = current.rubric.reduce((s, r) => s + r.points, 0);
  const max = Math.max(1, ...current.rubric.map((r) => r.points));
  const deadline = current.submissionDeadline && !deadlinePassed(current) ? new Date(current.submissionDeadline) : null;
  const siteRegistration = features.accounts && current.submissionsOpen && !deadlinePassed(current);
  const steps = stepsOf(current.requirements);
  const faq = current.faq.length ? current.faq : defaultFaq(current);

  return (
    <>
      <PageHeader
        section="06"
        eyebrow={[current.season, current.editionLabel].filter(Boolean).join(" · ") || "Research forum"}
        title={current.name}
        aside={
          deadline ? (
            <div className="bg-navy p-5">
              <p className="dateline mb-3 text-cream/60">Submissions close in</p>
              <Countdown iso={deadline.toISOString()} />
            </div>
          ) : undefined
        }
      >
        {current.intro || "Students present original research on migration and remittances in Central Asia."}
        {current.theme && (
          <span className="mt-3 block text-base">
            <span className="font-medium text-navy">Theme:</span> {current.theme}
          </span>
        )}
      </PageHeader>

      {notices.length > 0 && (
        <section aria-label="Announcements" className="page">
          <ul className="space-y-3">
            {notices.map((n) => (
              <li key={n.id} className="border-l-4 border-gold bg-paper px-5 py-4">
                <p className="font-medium text-navy">{n.title}</p>
                {n.body && <p className="mt-1 text-sm text-ink-soft">{n.body}</p>}
                {n.link && (
                  <Link href={n.link} className="link mt-1 inline-block text-sm">
                    Read more
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Key facts */}
      <section aria-label="Key facts" className="page py-12">
        <dl className="grid border-y-2 border-navy sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Dates", current.datesText || "To be announced"],
            ["Submission deadline", current.submissionDeadline ? formatDeadline(current.submissionDeadline) : "To be announced"],
            ["Format", current.format],
            ["Who can apply", current.eligibility],
          ].map(([k, v], i) => (
            <div key={k} className="load-in border-cream-300 py-6 sm:border-l sm:px-6 sm:first:border-l-0 sm:first:pl-0" style={{ "--d": `${500 + i * 100}ms` } as CSSProperties}>
              <dt className="dateline">{k}</dt>
              <dd className="mt-2 font-serif text-lg leading-snug text-navy">
                <WithPlaceholders text={v} />
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Themes */}
      <section aria-labelledby="themes" className="page py-16">
        <MapDefs />
        <SectionHead no="06.1" title="Suggested themes" id="themes" />
        <p className="mb-2 max-w-measure text-ink-soft lg:ml-[calc((100%+var(--gutter))/6)]">
          Status: <span className="font-medium text-navy">{current.submissionsOpen && !deadlinePassed(current) ? "Submissions open" : EDITION_STATUS_LABEL[current.status]}</span>
        </p>
        <p className="mb-8 max-w-measure text-ink-soft lg:ml-[calc((100%+var(--gutter))/6)]">
          Any rigorous research on migration economics in Central Asia is welcome. These themes are a starting point.
        </p>
        <ThemesMap themes={current.themes} map={<MapSvg variant="mini" className="h-auto w-full" />} />
      </section>

      {/* Steps */}
      {steps.length > 0 && (
        <section aria-labelledby="steps" className="page py-16">
          <SectionHead no="06.2" title="How to apply" id="steps" />
          <ol className="grid gap-6 md:grid-cols-2 lg:ml-[calc((100%+var(--gutter))/6)] lg:grid-cols-4">
            {steps.map((st, i) => (
              <li key={st.title} className="rounded-[24px] border border-cream-300 bg-paper p-6" data-reveal="up" style={{ "--d": `${i * 120}ms` } as CSSProperties}>
                <span className="font-mono text-xs text-turquoise-ink">Step 0{i + 1}</span>
                <p className="mt-3 font-serif text-h3 text-midnight">{st.title}</p>
                <p className="mt-2 text-ink-soft">{st.text}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Timeline */}
      <section aria-labelledby="timeline" className="page py-16">
        <SectionHead no="06.3" title="Timeline" id="timeline" />
        <div className="grid-12">
          <div className="relative col-span-12 lg:col-span-8 lg:col-start-3">
            <div aria-hidden="true" className="absolute bottom-3 left-0 top-3 w-px bg-gold" data-reveal="spine" />
            <TimelineMarker isoDates={current.timeline.map((t) => t.isoDate)} />
            <ol className="relative space-y-10">
              {current.timeline.map((item, i) => (
                <li key={item.label} className="relative pl-10" data-reveal="left" style={{ "--d": `${200 + i * 220}ms` } as CSSProperties}>
                  <span aria-hidden="true" className="absolute -left-[7px] top-2 h-[15px] w-[15px] rounded-full border-2 border-gold bg-cream" />
                  <p className="dateline">Step {i + 1}</p>
                  <p className="mt-1 font-serif text-h3 text-navy">{item.label}</p>
                  {item.date && <p className="mt-1 text-ink-soft">{item.date}</p>}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* How to submit */}
      <section aria-labelledby="submit" className="on-dark bg-deep py-20 text-cream">
        <div className="page grid-12 gap-y-6">
          <p className="col-span-12 font-mono text-label uppercase text-turquoise-light lg:col-span-2 lg:pt-3">§ 06.4</p>
          <div className="col-span-12 lg:col-span-7">
            <h2 id="submit" className="font-serif text-h2" data-reveal="up">
              How to submit
            </h2>
            {current.instructions && <p className="mt-4 max-w-measure text-lead text-cream/85">{current.instructions}</p>}
            <div className="mt-8 flex flex-wrap items-center gap-4">
              {siteRegistration ? (
                <>
                  <Link href="/forum/submit" className="btn btn-light">
                    Register and submit <Glyph name="arrow" className="arrow" />
                  </Link>
                  <Link href="/forum/my" className="text-sm text-cream/85 underline decoration-gold-light underline-offset-4">
                    My Research Forum
                  </Link>
                </>
              ) : (
                <>
                  <p className="w-full text-cream/85">
                    {deadlinePassed(current) ? "The submission deadline has passed." : "Submissions are not open on the site yet."} You can still send your abstract by email.
                  </p>
                  <a href={`mailto:${site.email}?subject=${encodeURIComponent(`${current.name}: research submission`)}`} className="btn btn-light">
                    Email your submission <Glyph name="mail" className="arrow" />
                  </a>
                  {features.accounts && (
                    <Link href="/forum/my" className="text-sm text-cream/85 underline decoration-gold-light underline-offset-4">
                      My Research Forum
                    </Link>
                  )}
                </>
              )}
            </div>
            <p className="mt-6 text-sm text-cream/75">
              Questions?{" "}
              <Link href="/contact" className="underline decoration-gold-light underline-offset-4">
                Contact us
              </Link>
              .
            </p>
          </div>
        </div>
      </section>

      {/* Rubric */}
      {current.rubric.length > 0 && (
      <section aria-labelledby="rubric-title" id="rubric" className="page py-20">
        <SectionHead no="06.5" title="Judging rubric" id="rubric-title" />
        <div className="grid-12">
          <div className="col-span-12 lg:col-span-9 lg:col-start-3">
            <p className="max-w-measure text-ink-soft">Finalists are scored out of {total} points by a panel of economics professors.</p>
            <table className="mt-8 w-full border-collapse text-left">
              <caption className="sr-only">Judging rubric with points per criterion</caption>
              <thead>
                <tr className="border-b-2 border-navy">
                  <th scope="col" className="dateline py-3 pr-4 font-normal">Criterion</th>
                  <th scope="col" className="dateline hidden py-3 pr-4 font-normal md:table-cell">What judges look for</th>
                  <th scope="col" className="dateline py-3 text-right font-normal">Points</th>
                </tr>
              </thead>
              <tbody>
                {current.rubric.map((r, i) => (
                  <tr key={r.criterion} className="border-b border-cream-300 align-top">
                    <th scope="row" className="py-5 pr-4 font-serif text-lg font-normal text-navy">
                      {r.criterion}
                      <span className="mt-1 block font-sans text-sm text-ink-soft md:hidden">{r.description}</span>
                      <span className="mt-3 block h-1.5 w-full max-w-[16rem] bg-cream-200" aria-hidden="true">
                        <span className="block h-full bg-gold" data-reveal="bar" style={{ width: `${(r.points / max) * 100}%`, "--d": `${i * 150}ms` } as CSSProperties} />
                      </span>
                    </th>
                    <td className="hidden py-5 pr-4 text-ink-soft md:table-cell">{r.description}</td>
                    <td className="py-5 text-right font-serif text-h3 text-navy tnum">{r.points}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-gold">
                  <th scope="row" className="py-4 font-sans text-sm font-semibold uppercase tracking-[0.14em] text-navy">Total</th>
                  <td className="hidden md:table-cell" />
                  <td className="py-4 text-right font-serif text-h3 font-semibold text-navy tnum">{total}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </section>
      )}

      {/* Awards */}
      {current.awards.length > 0 && (
      <section aria-labelledby="awards" className="page py-16">
        <SectionHead no="06.6" title="Awards" id="awards" />
        <ol className="grid gap-x-[var(--gutter)] gap-y-8 md:grid-cols-3 lg:ml-[calc((100%+var(--gutter))/6)]">
          {current.awards.map((a, i) => (
            <li key={a} className="border-t border-gold pt-5" data-reveal="up" style={{ "--d": `${i * 120}ms` } as CSSProperties}>
              <span className="section-no text-sm">{["i.", "ii.", "iii.", "iv.", "v."][i] ?? `${i + 1}.`}</span>
              <p className="mt-2 font-serif text-lg text-navy">{a}</p>
            </li>
          ))}
        </ol>
      </section>

      )}

      {/* FAQ */}
      <section aria-labelledby="faq" className="page py-16">
        <SectionHead no="06.7" title="Frequently asked questions" id="faq" />
        <div className="space-y-0 border-t border-cream-300 lg:ml-[calc((100%+var(--gutter))/6)]">
          {faq.map((f) => (
            <details key={f.q} className="group border-b border-cream-300 py-5">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 font-serif text-lg text-navy">
                {f.q}
                <span aria-hidden="true" className="text-gold transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 max-w-measure text-ink-soft">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Editions */}
      <section aria-labelledby="past" className="page py-16">
        <SectionHead no="06.8" title="Editions" id="past" />
        <div className="lg:ml-[calc((100%+var(--gutter))/6)]">
          <article className="border-t-2 border-navy pt-6">
            <p className="dateline">Current edition · {EDITION_STATUS_LABEL[current.status]}</p>
            <h3 className="mt-1 font-serif text-h3 text-navy">{current.name}</h3>
            {current.datesText && <p className="mt-1 text-ink-soft">{current.datesText}</p>}
          </article>
          {pastEditions.length === 0 ? (
            <p className="mt-8 flex items-start gap-3 border-y border-cream-300 py-8 text-ink-soft">
              <Waypoint className="mt-1 shrink-0 text-gold" />
              The {current.name} is our first edition. Earlier editions will be archived here once they have taken place.
            </p>
          ) : (
            <ul className="mt-8 space-y-6">
              {pastEditions.map((ed) => (
                <li key={ed.slug} className="border-t border-cream-300 pt-5">
                  <Link href={`/forum/editions/${ed.slug}`} className="font-serif text-h3 text-navy hover:underline">
                    {ed.name}
                  </Link>
                  {ed.datesText && <p className="dateline mt-1">{ed.datesText}</p>}
                  {ed.summary && <p className="mt-2 max-w-measure text-ink-soft">{ed.summary}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
