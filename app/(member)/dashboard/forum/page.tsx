import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppPageHeader } from "@/components/member/AppPageHeader";
import { Tabs } from "@/components/member/Tabs";
import { Glyph } from "@/components/ornaments/Glyph";
import { features } from "@/lib/features";
import {
  activeAnnouncements,
  canEdit,
  deadlinePassed,
  defaultFaq,
  EDITION_STATUS_LABEL,
  formatDeadline,
  getCurrentEdition,
  listMySubmissions,
  stepsOf,
  SUBMISSION_STATUS_LABEL,
} from "@/lib/server/forum";
import { requireUser } from "@/lib/server/session";

export const metadata: Metadata = { title: "Research Forum", robots: { index: false } };
export const dynamic = "force-dynamic";

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="font-mono text-[0.68rem] uppercase tracking-[0.1em] text-cream/65">{label}</dt>
      <dd className="mt-1 text-cream">{children}</dd>
    </div>
  );
}

export default async function MemberForum() {
  if (!features.accounts) notFound();
  const user = await requireUser("/dashboard/forum");
  const [edition, subs, notices] = await Promise.all([getCurrentEdition(), listMySubmissions(user.id), activeAnnouncements("forum")]);
  const mine = subs.find((s) => s.edition_id === edition.id) ?? null;
  const editable = edition.id !== null && canEdit(mine, edition);
  const past = deadlinePassed(edition);
  const steps = stepsOf(edition.requirements);
  const faq = edition.faq.length ? edition.faq : defaultFaq(edition);

  const cta = mine
    ? editable
      ? { href: "/forum/submit", label: mine.status === "draft" ? "Continue your draft" : "Edit your submission" }
      : { href: "/forum/my", label: "View your submission" }
    : editable
      ? { href: "/forum/submit", label: "Start your submission" }
      : null;

  const tabs = [
    {
      id: "about",
      label: "About",
      content: (
        <div className="grid gap-8 md:grid-cols-2">
          <div className="space-y-4 text-ink">
            {edition.intro && <p className="text-lead text-ink-soft">{edition.intro}</p>}
            {edition.summary && <p>{edition.summary}</p>}
          </div>
          <dl className="space-y-4">
            {edition.eligibility && (
              <div>
                <dt className="font-mono text-label uppercase text-ink-muted">Who can take part</dt>
                <dd className="mt-1 text-ink">{edition.eligibility}</dd>
              </div>
            )}
            {edition.format && (
              <div>
                <dt className="font-mono text-label uppercase text-ink-muted">Format</dt>
                <dd className="mt-1 text-ink">{edition.format}</dd>
              </div>
            )}
          </dl>
        </div>
      ),
    },
    ...(edition.themes.length
      ? [
          {
            id: "themes",
            label: "Themes",
            content: (
              <ul className="grid gap-3 sm:grid-cols-2">
                {edition.themes.map((t, i) => (
                  <li key={t} className="flex items-start gap-3 rounded-xl border border-cream-300 bg-paper p-4">
                    <span className="font-mono text-sm text-turquoise-ink">{String(i + 1).padStart(2, "0")}</span>
                    <span className="text-ink">{t}</span>
                  </li>
                ))}
              </ul>
            ),
          },
        ]
      : []),
    ...(steps.length || edition.instructions
      ? [
          {
            id: "submit",
            label: "How to submit",
            content: (
              <div className="space-y-6">
                {edition.instructions && <p className="max-w-3xl whitespace-pre-line text-ink">{edition.instructions}</p>}
                {steps.length > 0 && (
                  <ol className="grid gap-4 md:grid-cols-3">
                    {steps.map((s, i) => (
                      <li key={s.title} className="rounded-xl border border-cream-300 bg-paper p-5">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-midnight font-mono text-sm text-cream">{i + 1}</span>
                        <p className="mt-3 font-serif text-[1.15rem] text-midnight">{s.title}</p>
                        {s.text && <p className="mt-1 text-sm text-ink-soft">{s.text}</p>}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            ),
          },
        ]
      : []),
    ...(edition.timeline.length
      ? [
          {
            id: "timeline",
            label: "Timeline",
            content: (
              <ol className="relative space-y-6 border-l border-cream-300 pl-6">
                {edition.timeline.map((t) => (
                  <li key={t.label} className="relative">
                    <span aria-hidden="true" className="absolute -left-[1.83rem] top-1.5 h-3 w-3 rounded-full border-2 border-paper bg-turquoise" />
                    <p className="font-mono text-sm text-coral-ink">{t.date}</p>
                    <p className="text-ink">{t.label}</p>
                  </li>
                ))}
              </ol>
            ),
          },
        ]
      : []),
    ...(edition.rubric.length
      ? [
          {
            id: "judging",
            label: "Judging",
            content: (
              <ul className="divide-y divide-cream-300 rounded-xl border border-cream-300 bg-paper">
                {edition.rubric.map((r) => (
                  <li key={r.criterion} className="flex items-start justify-between gap-6 p-4">
                    <div>
                      <p className="font-medium text-midnight">{r.criterion}</p>
                      {r.description && <p className="mt-1 text-sm text-ink-soft">{r.description}</p>}
                    </div>
                    <span className="shrink-0 font-mono text-sm text-turquoise-ink">{r.points} pts</span>
                  </li>
                ))}
              </ul>
            ),
          },
        ]
      : []),
    {
      id: "faq",
      label: "Questions",
      content: (
        <div className="space-y-3">
          {faq.map((f) => (
            <details key={f.q} className="group rounded-xl border border-cream-300 bg-paper p-4 open:border-turquoise/60">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-midnight">
                {f.q}
                <span aria-hidden="true" className="text-xl leading-none text-turquoise-ink transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-3 text-ink-soft">{f.a}</p>
            </details>
          ))}
        </div>
      ),
    },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 md:px-8 md:py-10">
      <AppPageHeader
        icon="forum"
        title="Research Forum"
        actions={
          subs.length > 0 ? (
            <Link href="/forum/my" className="btn btn-ghost min-h-11">
              My submissions ({subs.length})
            </Link>
          ) : undefined
        }
      >
        Present your own research to peers and reviewers. Everything about the current edition, and your submission, in one place.
      </AppPageHeader>

      {notices.map((n) => (
        <p key={n.id} className="mt-6 rounded-xl border border-coral/40 bg-paper px-5 py-4 text-ink">
          <span className="mr-3 font-mono text-[0.7rem] uppercase tracking-[0.1em] text-coral-ink">Announcement</span>
          {n.title}
          {n.link && (
            <Link href={n.link} className="link ml-3 text-sm">
              Details
            </Link>
          )}
        </p>
      ))}

      <section aria-labelledby="edition-h" className="on-dark relative mt-8 overflow-hidden rounded-2xl bg-[linear-gradient(120deg,#101B33_0%,#193B64_70%,#25507F_100%)] p-6 text-cream md:p-8">
        <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-coral/20 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 font-mono text-[0.68rem] uppercase tracking-[0.1em] text-turquoise-light">
              <span className="h-1.5 w-1.5 rounded-full bg-turquoise-light" />
              {EDITION_STATUS_LABEL[edition.status]}
            </p>
            <h2 id="edition-h" className="mt-4 font-serif text-[clamp(1.6rem,3vw,2.2rem)] leading-tight">
              {edition.name}
            </h2>
            {edition.theme && <p className="mt-2 max-w-2xl text-cream/80">{edition.theme}</p>}
          </div>
          {cta && (
            <Link href={cta.href} className="btn min-h-11 bg-turquoise text-midnight hover:bg-turquoise-light">
              {cta.label} <Glyph name="arrow" className="arrow" />
            </Link>
          )}
        </div>
        <dl className="relative mt-8 grid gap-6 border-t border-white/10 pt-6 sm:grid-cols-3">
          <Fact label="Dates">{edition.datesText || "To be announced"}</Fact>
          <Fact label="Submission deadline">
            {edition.submissionDeadline ? formatDeadline(edition.submissionDeadline) : "To be announced"}
          </Fact>
          <Fact label="Your submission">
            {mine ? SUBMISSION_STATUS_LABEL[mine.status] : past ? "Deadline passed" : edition.submissionsOpen ? "Not started" : "Opens on the site soon"}
          </Fact>
        </dl>
      </section>

      <section aria-label="Edition details" className="mt-10">
        <Tabs label="Edition details" tabs={tabs} />
      </section>
    </div>
  );
}
