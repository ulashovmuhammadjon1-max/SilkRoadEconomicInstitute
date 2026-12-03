import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppPageHeader } from "@/components/member/AppPageHeader";
import { Tabs } from "@/components/member/Tabs";
import { Glyph } from "@/components/ornaments/Glyph";
import { features } from "@/lib/features";
import { getCriteria, totalMax } from "@/lib/server/comp/criteria";
import { compEnabled, getSettings } from "@/lib/server/comp/core";
import { getMyTeamForUser, TEAM_STATUS_LABEL } from "@/lib/server/comp/membership";
import { query } from "@/lib/server/db";
import { activeAnnouncements } from "@/lib/server/dashboard";
import { requireUser } from "@/lib/server/session";

export const metadata: Metadata = { title: "Case Competition", robots: { index: false } };
export const dynamic = "force-dynamic";

const STEPS = [
  { no: "01", t: "Analyze", d: "Receive an economic challenge and understand the underlying problem." },
  { no: "02", t: "Develop", d: "Work with your team to develop a practical economic or policy solution." },
  { no: "03", t: "Present", d: "Your team leader presents your recommendations to the judging panel." },
];

export default async function MemberCompetition() {
  if (!features.accounts) notFound();
  const user = await requireUser("/dashboard/competition");
  const enabled = compEnabled();
  const [settings, team, criteria, notices, teams] = await Promise.all([
    enabled ? getSettings().catch(() => null) : null,
    enabled ? getMyTeamForUser(user.id) : null,
    enabled ? getCriteria().catch(() => []) : [],
    activeAnnouncements(["competition", "all"]),
    enabled ? query<{ c: number }>("select count(*)::int c from comp_teams where status = 'registered'").catch(() => [{ c: 0 }]) : [{ c: 0 }],
  ]);
  const maxTeams = settings?.max_teams ?? 10;
  const spots = Math.max(0, maxTeams - (teams[0]?.c ?? 0));
  const minutes = Math.round((settings?.discussion_seconds ?? 600) / 60);
  const status = !settings
    ? "Registration opens soon"
    : settings.results_published
      ? "Results published"
      : settings.status === "ended"
        ? "Completed"
        : settings.status === "live" || settings.status === "paused"
          ? "In progress"
          : !settings.registration_open
            ? "Registration closed"
            : spots === 0
              ? "Full · waiting list open"
              : "Registration open";
  const cta = team
    ? { href: "/competition/team", label: "Open your team page" }
    : settings?.registration_open
      ? { href: "/competition/register", label: spots === 0 ? "Join the waiting list" : "Register your team" }
      : null;
  const caseMax = totalMax(criteria);
  const eventDate = settings?.event_date && !settings.event_date.startsWith("[") ? settings.event_date : "To be announced";

  const tabs = [
    {
      id: "format",
      label: "Format",
      content: (
        <div>
          <p className="max-w-3xl text-ink-soft">
            Each case is a short, realistic economic problem. There is no single right answer: judges reward clear thinking, sound reasoning and practical ideas.
          </p>
          <ol className="mt-6 grid gap-4 md:grid-cols-3">
            {STEPS.map((s) => (
              <li key={s.no} className="rounded-xl border border-cream-300 bg-paper p-5">
                <span className="font-mono text-sm text-coral-ink">{s.no}</span>
                <p className="mt-2 font-serif text-[1.3rem] text-midnight">{s.t}</p>
                <p className="mt-1 text-sm text-ink-soft">{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      ),
    },
    {
      id: "rules",
      label: "Who can take part",
      content: (
        <ul className="max-w-3xl space-y-3 text-ink">
          {[
            "High school and university students from any country.",
            "Teams of exactly three. One person registers the whole team and chooses a team leader.",
            "Every participant needs a free SREI account to open the team page.",
            "Three economic cases, solved one after another.",
            "The team leader submits the written recommendation and presents it to the judges.",
            "On the day, the organizers announce a competition code that lets your team in.",
          ].map((r) => (
            <li key={r} className="flex gap-3">
              <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-turquoise" />
              {r}
            </li>
          ))}
        </ul>
      ),
    },
    {
      id: "judging",
      label: "Judging",
      content:
        criteria.length > 0 ? (
          <div>
            <ul className="divide-y divide-cream-300 rounded-xl border border-cream-300 bg-paper">
              {criteria
                .filter((c) => c.max > 0)
                .map((c) => (
                  <li key={c.key} className="flex items-center justify-between gap-6 p-4">
                    <span className="text-midnight">{c.label}</span>
                    <span className="font-mono text-sm text-turquoise-ink">{c.max} pts</span>
                  </li>
                ))}
            </ul>
            <p className="mt-4 text-sm text-ink-soft">
              Each case is scored out of {caseMax}. A case&rsquo;s score is the average of the judges&rsquo; scores; the overall score is the sum of the three cases.
            </p>
          </div>
        ) : (
          <p className="text-ink-soft">The judging criteria are published here before registration opens.</p>
        ),
    },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 md:px-8 md:py-10">
      <AppPageHeader
        icon="trophy"
        title="Case Competition"
        actions={
          <Link href="/competition" className="btn btn-ghost min-h-11">
            Public competition page
          </Link>
        }
      >
        Solve real economics cases with your team, against the clock, and present your recommendations to judges.
      </AppPageHeader>

      {notices.map((n) => (
        <p key={n.id} className="mt-6 rounded-xl border border-coral/40 bg-paper px-5 py-4 text-ink">
          <span className="mr-3 font-mono text-[0.7rem] uppercase tracking-[0.1em] text-coral-ink">Announcement</span>
          {n.title}
        </p>
      ))}

      <section aria-labelledby="comp-h" className="on-dark relative mt-8 overflow-hidden rounded-2xl bg-[linear-gradient(120deg,#101B33_0%,#193B64_60%,#0B706C_100%)] p-6 text-cream md:p-8">
        <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-gold/25 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 font-mono text-[0.68rem] uppercase tracking-[0.1em] text-turquoise-light">
              <span className="h-1.5 w-1.5 rounded-full bg-turquoise-light" />
              {status}
            </p>
            <h2 id="comp-h" className="mt-4 font-serif text-[clamp(1.6rem,3vw,2.2rem)] leading-tight">
              {settings?.name ?? "Economics Case Competition"}
            </h2>
          </div>
          {cta && (
            <Link href={cta.href} className="btn min-h-11 bg-turquoise text-midnight hover:bg-turquoise-light">
              {cta.label} <Glyph name="arrow" className="arrow" />
            </Link>
          )}
        </div>
        <dl className="relative mt-8 grid gap-6 border-t border-white/10 pt-6 sm:grid-cols-4">
          {[
            { k: "Date", v: eventDate },
            { k: "Teams", v: `${maxTeams} teams of 3` },
            { k: "Per case", v: `${minutes} minutes` },
            { k: "Your team", v: team ? `${team.name}${team.teamCode ? ` · ${team.teamCode}` : ""} · ${TEAM_STATUS_LABEL[team.status]}` : "Not registered" },
          ].map((f) => (
            <div key={f.k}>
              <dt className="font-mono text-[0.68rem] uppercase tracking-[0.1em] text-cream/65">{f.k}</dt>
              <dd className="mt-1 text-cream">{f.v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-label="Competition details" className="mt-10">
        <Tabs label="Competition details" tabs={tabs} />
      </section>
    </div>
  );
}
