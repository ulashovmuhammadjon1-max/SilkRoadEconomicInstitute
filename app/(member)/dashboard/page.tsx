import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Glyph, type GlyphName } from "@/components/ornaments/Glyph";
import { FORUM_STATUS, StatusTag, TEAM_STATUS } from "@/components/member/StatusTag";
import { features } from "@/lib/features";
import { adminState } from "@/lib/server/admin-auth";
import { activeAnnouncements, myCompetitionTeam, myForumSubmissions, upcomingActivities } from "@/lib/server/dashboard";
import { listSaved, recentViews, unreadCount } from "@/lib/server/member";
import { listPosts } from "@/lib/server/posts";
import { getProfile, requireUser } from "@/lib/server/session";

export const metadata: Metadata = { title: "My dashboard", robots: { index: false } };
export const dynamic = "force-dynamic";

const fmtDate = (d: Date | string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

type Destination = { href: string; icon: GlyphName; title: string; text: string; action: string; tint: string; meta?: string };

function DestinationCard({ d }: { d: Destination }) {
  return (
    <li>
      <Link
        href={d.href}
        className="group flex h-full flex-col rounded-xl border border-cream-300 bg-paper p-6 shadow-[0_1px_2px_rgba(16,27,51,0.04)] transition hover:-translate-y-0.5 hover:border-turquoise/60 hover:shadow-[0_10px_30px_-12px_rgba(16,27,51,0.25)]"
      >
        <span className={`inline-flex h-11 w-11 items-center justify-center rounded-lg ${d.tint}`}>
          <Glyph name={d.icon} size={22} />
        </span>
        <span className="mt-5 flex items-baseline justify-between gap-3">
          <span className="font-serif text-[1.35rem] leading-snug text-midnight">{d.title}</span>
          {d.meta && <span className="shrink-0 font-mono text-[0.7rem] uppercase tracking-[0.08em] text-ink-muted">{d.meta}</span>}
        </span>
        <span className="mt-2 flex-1 text-[0.95rem] leading-relaxed text-ink-soft">{d.text}</span>
        <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-turquoise-ink group-hover:text-midnight">
          {d.action} <Glyph name="arrow" size={16} className="transition-transform group-hover:translate-x-0.5" />
        </span>
      </Link>
    </li>
  );
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  if (!features.accounts) notFound();
  const user = await requireUser("/dashboard");
  const sp = await searchParams;
  const [profile, activities, forum, team, announcements, saved, views, unread, articles, admin] = await Promise.all([
    getProfile(user.id),
    upcomingActivities(),
    myForumSubmissions(user.id),
    myCompetitionTeam(user.id),
    activeAnnouncements(["dashboard", "all"]),
    listSaved(user.id),
    recentViews(user.id, 1),
    unreadCount(user.id),
    listPosts("article"),
    adminState(),
  ]);
  const first = (profile?.full_name || user.name || "").split(" ")[0];
  const lastArticle = views.find((v) => v.kind === "article");
  const continueTo = lastArticle && articles.find((a) => a.slug === lastArticle.slug);
  const openForum = forum.find((f) => ["draft", "revision_requested"].includes(f.status));

  const destinations: Destination[] = [
    {
      href: continueTo ? `/dashboard/articles/${continueTo.slug}` : "/dashboard/articles",
      icon: "book",
      title: "Articles",
      text: continueTo
        ? `Pick up where you left off: “${continueTo.title}”.`
        : "Short, sourced explainers on migration, remittances and the economies of Central Asia.",
      action: continueTo ? "Continue reading" : "Start reading",
      meta: articles.length ? `${articles.length} articles` : undefined,
      tint: "bg-turquoise/10 text-turquoise-ink",
    },
    {
      href: "/dashboard/forum",
      icon: "forum",
      title: "Research Forum",
      text: forum.length
        ? openForum
          ? "You have a submission in progress. Finish it before the deadline."
          : "Follow the review status of your research submissions."
        : "Present your own research to peers and reviewers at the student Research Forum.",
      action: forum.length ? (openForum ? "Continue your submission" : "View my submissions") : "Propose your research",
      tint: "bg-coral/15 text-coral-ink",
    },
    {
      href: "/dashboard/competition",
      icon: "trophy",
      title: "Case Competition",
      text: team
        ? `Your team ${team.name}${team.team_code ? ` (${team.team_code})` : ""} is registered. Open the team page for rounds and updates.`
        : "Solve a real economics case with your team, against the clock, and present it to judges.",
      action: team ? "Open your team" : "Enter the competition",
      tint: "bg-gold/20 text-gold-dark",
    },
    {
      href: "/saved",
      icon: "bookmark",
      title: "Saved library",
      text: saved.length ? "The articles and papers you kept for later, in one place." : "Save any article with one click and find it here later.",
      action: "Open your library",
      meta: saved.length ? `${saved.length} saved` : undefined,
      tint: "bg-lavender-soft text-lavender-ink",
    },
    {
      href: "/notifications",
      icon: "bell",
      title: "Notifications",
      text: "Confirmations, deadline reminders and updates on your submissions.",
      action: unread ? "Read what's new" : "See all notifications",
      meta: unread ? `${unread} unread` : undefined,
      tint: "bg-navy-700/10 text-navy-700",
    },
    {
      href: "/account/settings",
      icon: "gear",
      title: "Account settings",
      text: "Your profile, email preferences, password and privacy.",
      action: "Manage your account",
      tint: "bg-sand-soft text-ink-soft",
    },
    ...(admin === "none"
      ? []
      : [
          {
            href: admin === "admin" ? "/admin" : "/admin/verify",
            icon: "shield" as const,
            title: "Admin dashboard",
            text: "Publish content, review submissions and manage members.",
            action: "Open admin",
            tint: "bg-midnight text-cream",
          },
        ]),
  ];

  const deadlines = [
    ...forum
      .filter((f) => f.deadline && new Date(f.deadline) > new Date() && ["draft", "revision_requested"].includes(f.status))
      .map((f) => ({ label: `${f.edition}: submission deadline`, date: f.deadline as Date, href: "/forum/my" })),
    ...activities.filter((a) => a.deadline && a.deadline > new Date()).map((a) => ({ label: `${a.title}: submissions close`, date: a.deadline as Date, href: a.href })),
  ].filter((d, i, arr) => arr.findIndex((x) => x.label === d.label) === i);
  const hasActivity = forum.length > 0 || team !== null;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 md:px-8 md:py-10">
      <section
        aria-labelledby="welcome-h"
        className="on-dark relative overflow-hidden rounded-2xl bg-[linear-gradient(120deg,#101B33_0%,#193B64_55%,#0B706C_100%)] px-6 py-9 text-cream md:px-10 md:py-11"
      >
        <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-turquoise/25 blur-3xl" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-24 right-40 h-56 w-56 rounded-full bg-coral/20 blur-3xl" />
        <p className="relative font-mono text-label uppercase text-turquoise-light">Silk Road Economic Institute</p>
        <h1 id="welcome-h" className="relative mt-3 font-serif text-[clamp(2rem,4.2vw,3rem)] leading-tight text-cream">
          {sp.welcome ? "Welcome" : "Welcome back"}
          {first ? `, ${first}` : ""}
        </h1>
        <p className="relative mt-2 text-lead text-cream/80">
          {sp.welcome ? "Your account is ready. Where would you like to start?" : "What would you like to work on today?"}
        </p>
      </section>

      {announcements.length > 0 && (
        <section aria-label="Announcements" className="mt-6 space-y-3">
          {announcements.map((a) => (
            <div key={a.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-xl border border-coral/40 bg-paper px-5 py-4">
              <span className="font-mono text-[0.7rem] uppercase tracking-[0.1em] text-coral-ink">Announcement</span>
              <p className="font-medium text-midnight">{a.title}</p>
              {a.body && <p className="w-full text-sm text-ink-soft md:w-auto">{a.body}</p>}
              {a.link && (
                <Link href={a.link} className="link text-sm">
                  Details
                </Link>
              )}
            </div>
          ))}
        </section>
      )}

      <section aria-labelledby="go-h" className="mt-10">
        <h2 id="go-h" className="font-serif text-[1.6rem] text-midnight">
          Where would you like to go?
        </h2>
        <ul className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {destinations.map((d) => (
            <DestinationCard key={d.title} d={d} />
          ))}
        </ul>
      </section>

      <div className="mt-12 grid gap-6 lg:grid-cols-3">
        <section aria-labelledby="activity-h" className="rounded-xl border border-cream-300 bg-paper p-6 lg:col-span-2">
          <h2 id="activity-h" className="font-mono text-label uppercase text-midnight">
            Your activity
          </h2>
          {!hasActivity ? (
            <p className="mt-4 text-ink-soft">
              Nothing here yet, and that is fine. When you submit research to the Research Forum or register a team for the Case Competition, its status and next
              steps will appear here.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-cream-300">
              {forum.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div>
                    <p className="font-mono text-[0.7rem] uppercase tracking-[0.1em] text-ink-muted">Research Forum · {f.edition}</p>
                    <p className="mt-1 font-serif text-[1.15rem] text-midnight">{f.title || "Untitled submission"}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <StatusTag status={FORUM_STATUS[f.status] ?? f.status} />
                    <Link href="/forum/my" className="link text-sm">
                      Open
                    </Link>
                  </div>
                </li>
              ))}
              {team && (
                <li className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div>
                    <p className="font-mono text-[0.7rem] uppercase tracking-[0.1em] text-ink-muted">
                      Case Competition{team.team_code ? ` · Team ${team.team_code}` : ""}
                      {team.is_leader ? " · Team leader" : ""}
                    </p>
                    <p className="mt-1 font-serif text-[1.15rem] text-midnight">{team.name}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <StatusTag status={TEAM_STATUS[team.status] ?? team.status} />
                    <Link href="/competition/team" className="link text-sm">
                      Team page
                    </Link>
                  </div>
                </li>
              )}
            </ul>
          )}
        </section>

        <section aria-labelledby="deadlines-h" className="rounded-xl border border-cream-300 bg-paper p-6">
          <h2 id="deadlines-h" className="font-mono text-label uppercase text-midnight">
            Upcoming
          </h2>
          {deadlines.length === 0 && activities.length === 0 ? (
            <p className="mt-4 text-sm text-ink-soft">No dates for you right now. They appear here as soon as they are announced.</p>
          ) : (
            <ul className="mt-4 space-y-4">
              {deadlines.map((d) => (
                <li key={d.label}>
                  <Link href={d.href} className="block hover:text-turquoise-ink">
                    <span className="block font-mono text-sm text-coral-ink">{fmtDate(d.date)}</span>
                    <span className="block text-ink">{d.label}</span>
                  </Link>
                </li>
              ))}
              {activities
                .filter((a) => !deadlines.some((d) => d.label.startsWith(a.title)))
                .map((a) => (
                  <li key={a.key}>
                    <Link href={a.key === "forum" ? "/dashboard/forum" : a.key === "competition" ? "/dashboard/competition" : a.href} className="block hover:text-turquoise-ink">
                      <span className="flex items-center gap-2">
                        <span className="font-mono text-[0.7rem] uppercase tracking-[0.1em] text-ink-muted">{a.kind}</span>
                        <StatusTag status={a.status} />
                      </span>
                      <span className="mt-1 block text-ink">{a.title}</span>
                      {a.when && <span className="block text-sm text-ink-soft">{a.when}</span>}
                    </Link>
                  </li>
                ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
