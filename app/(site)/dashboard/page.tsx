import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Glyph } from "@/components/ornaments/Glyph";
import { FORUM_STATUS, StatusTag, TEAM_STATUS } from "@/components/member/StatusTag";
import { features } from "@/lib/features";
import { adminState } from "@/lib/server/admin-auth";
import { activeAnnouncements, myCompetitionTeam, myForumSubmissions, upcomingActivities } from "@/lib/server/dashboard";
import { listNotifications, listSaved, recentViews } from "@/lib/server/member";
import { featuredPosts, KIND_LABEL, listAllPublic, postUrl, type Post } from "@/lib/server/posts";
import { getProfile, requireUser } from "@/lib/server/session";

export const metadata: Metadata = { title: "My dashboard", robots: { index: false } };
export const dynamic = "force-dynamic";

const fmtDate = (d: Date | string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function PostLine({ p, note }: { p: Post; note?: string }) {
  return (
    <li className="border-t border-cream-300 py-4 first:border-t-0">
      <p className="font-mono text-[0.7rem] uppercase tracking-[0.1em] text-ink-muted">
        {KIND_LABEL[p.kind]}
        {p.category ? ` · ${p.category.name}` : ""}
        {note ? ` · ${note}` : ""}
      </p>
      <Link href={postUrl(p)} className="mt-1 block font-serif text-[1.2rem] leading-snug text-midnight hover:text-turquoise-ink">
        {p.title}
      </Link>
    </li>
  );
}

function Panel({ title, id, children, action }: { title: string; id: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-t-2 border-midnight pt-4">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id={id} className="font-mono text-label uppercase text-midnight">
          {title}
        </h2>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  if (!features.accounts) notFound();
  const user = await requireUser("/dashboard");
  const sp = await searchParams;
  const [profile, activities, forum, team, announcements, saved, views, notes, featured, all, admin] = await Promise.all([
    getProfile(user.id),
    upcomingActivities(),
    myForumSubmissions(user.id),
    myCompetitionTeam(user.id),
    activeAnnouncements(["dashboard", "all"]),
    listSaved(user.id),
    recentViews(user.id, 4),
    listNotifications(user.id, 4),
    featuredPosts(4),
    listAllPublic(),
    adminState(),
  ]);
  const first = (profile?.full_name || user.name || "").split(" ")[0];
  const find = (kind: string, slug: string) => all.find((p) => p.kind === kind && p.slug === slug);
  const recent = views.map((v) => find(v.kind, v.slug)).filter((p): p is Post => Boolean(p));
  const savedPosts = saved.map((s) => find(s.kind, s.slug)).filter((p): p is Post => Boolean(p));
  const latest = [...all].sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : -1)).filter((p) => !featured.includes(p)).slice(0, 3);
  const deadlines = [
    ...forum
      .filter((f) => f.deadline && new Date(f.deadline) > new Date() && ["draft", "revision_requested"].includes(f.status))
      .map((f) => ({ label: `${f.edition}: submission deadline`, date: f.deadline as Date, href: "/forum/my" })),
    ...activities.filter((a) => a.deadline && a.deadline > new Date()).map((a) => ({ label: `${a.title}: submissions close`, date: a.deadline as Date, href: a.href })),
  ].filter((d, i, arr) => arr.findIndex((x) => x.label === d.label) === i);
  const hasActivity = forum.length > 0 || team !== null;

  return (
    <>
      <section className="on-dark bg-midnight text-cream">
        <div className="page py-12 md:py-16">
          <p className="font-mono text-label uppercase text-turquoise-light">{first ? `Signed in · ${first}` : "Signed in"}</p>
          <h1 className="mt-4 max-w-3xl font-serif text-h1 text-cream">Welcome to the Silk Road Economic Institute</h1>
          <p className="mt-4 max-w-2xl text-cream/75">
            {sp.welcome
              ? "Your account is ready. This is your dashboard: research you save, your forum submissions and competition updates will gather here."
              : "Research, events and your own work at the institute, in one place."}
          </p>
          <nav aria-label="Quick access" className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-ui">
            {[
              { href: "/articles", label: "Articles" },
              { href: "/papers", label: "Working papers" },
              { href: "/forum", label: "Research Forum" },
              { href: "/competition", label: "Case Competition" },
              { href: "/saved", label: "Saved" },
              { href: "/account/settings", label: "Settings" },
              ...(admin === "none" ? [] : [{ href: admin === "admin" ? "/admin" : "/admin/verify", label: "Admin dashboard" }]),
            ].map((l) => (
              <Link key={l.href} href={l.href} className="inline-flex items-center gap-1.5 text-cream/80 underline decoration-turquoise/60 underline-offset-4 hover:text-cream">
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
      </section>

      {announcements.length > 0 && (
        <section aria-label="Announcements" className="border-b border-cream-300 bg-cream-50">
          <div className="page divide-y divide-cream-300">
            {announcements.map((a) => (
              <div key={a.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-4">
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
          </div>
        </section>
      )}

      <div className="page grid gap-x-12 gap-y-12 py-12 md:py-16 lg:grid-cols-12">
        <div className="space-y-12 lg:col-span-8">
          <Panel title="Your activity" id="activity-h">
            {!hasActivity ? (
              <div className="bg-cream-50 p-6">
                <p className="font-serif text-h3 text-midnight">Nothing here yet, and that is fine.</p>
                <p className="mt-2 max-w-xl text-ink-soft">
                  When you submit research to the Research Forum or register a team for the Case Competition, your registrations, their status and next steps
                  will appear here.
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <Link href="/forum" className="btn btn-primary min-h-11">
                    Explore the Research Forum <Glyph name="arrow" className="arrow" />
                  </Link>
                  <Link href="/competition" className="btn btn-ghost min-h-11">
                    About the Case Competition
                  </Link>
                </div>
              </div>
            ) : (
              <ul className="divide-y divide-cream-300 border-y border-cream-300">
                {forum.map((f) => (
                  <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                    <div>
                      <p className="font-mono text-[0.7rem] uppercase tracking-[0.1em] text-ink-muted">My Research Forum · {f.edition}</p>
                      <p className="mt-1 font-serif text-[1.2rem] text-midnight">{f.title || "Untitled submission"}</p>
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
                      <p className="mt-1 font-serif text-[1.2rem] text-midnight">{team.name}</p>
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
          </Panel>

          <Panel title="Upcoming activities" id="upcoming-h">
            {activities.length === 0 ? (
              <p className="text-ink-soft">No events are scheduled at the moment.</p>
            ) : (
              <ul className="grid gap-6 sm:grid-cols-2">
                {activities.map((a) => (
                  <li key={a.key} className="border border-cream-300 bg-paper p-5">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-mono text-[0.7rem] uppercase tracking-[0.1em] text-ink-muted">{a.kind}</p>
                      <StatusTag status={a.status} />
                    </div>
                    <p className="mt-3 font-serif text-[1.3rem] leading-snug text-midnight">{a.title}</p>
                    {a.when && <p className="mt-1 text-sm text-ink-soft">{a.when}</p>}
                    <Link href={a.href} className="mt-4 inline-flex items-center gap-1.5 text-sm text-turquoise-ink hover:text-midnight">
                      Details <Glyph name="arrow" size={16} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            title="Featured research"
            id="featured-h"
            action={
              <Link href="/articles" className="link text-sm">
                All articles
              </Link>
            }
          >
            {featured.length === 0 ? <p className="text-ink-soft">New research will appear here.</p> : <ul>{featured.map((p) => <PostLine key={p.id} p={p} />)}</ul>}
          </Panel>

          {latest.length > 0 && (
            <Panel title="Recently published" id="latest-h">
              <ul>
                {latest.map((p) => (
                  <PostLine key={p.id} p={p} note={fmtDate(p.publishedAt)} />
                ))}
              </ul>
            </Panel>
          )}
        </div>

        <aside className="space-y-12 lg:col-span-4">
          <Panel title="Deadlines" id="deadlines-h">
            {deadlines.length === 0 ? (
              <p className="text-sm text-ink-soft">No deadlines for you right now. Dates are added here as soon as they are announced.</p>
            ) : (
              <ul className="space-y-3">
                {deadlines.map((d) => (
                  <li key={d.label}>
                    <Link href={d.href} className="block hover:text-turquoise-ink">
                      <span className="block font-mono text-sm text-coral-ink">{fmtDate(d.date)}</span>
                      <span className="block text-ink">{d.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            title="Notifications"
            id="notes-h"
            action={
              <Link href="/notifications" className="link text-sm">
                All
              </Link>
            }
          >
            {notes.length === 0 ? (
              <p className="text-sm text-ink-soft">No notifications yet.</p>
            ) : (
              <ul className="space-y-4">
                {notes.map((n) => (
                  <li key={n.id} className="flex gap-3">
                    <span aria-hidden="true" className={`mt-2 h-2 w-2 shrink-0 rounded-full ${n.read_at ? "bg-cream-300" : "bg-coral"}`} />
                    <Link href={n.link || "/notifications"} className="text-sm text-ink hover:text-turquoise-ink">
                      {n.title}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            title="Saved"
            id="saved-h"
            action={
              savedPosts.length > 0 ? (
                <Link href="/saved" className="link text-sm">
                  Library
                </Link>
              ) : undefined
            }
          >
            {savedPosts.length === 0 ? (
              <p className="text-sm text-ink-soft">Use the Save button on any article or working paper to keep it here.</p>
            ) : (
              <ul>
                {savedPosts.slice(0, 4).map((p) => (
                  <PostLine key={p.id} p={p} />
                ))}
              </ul>
            )}
          </Panel>

          {recent.length > 0 && (
            <Panel title="Recently viewed" id="recent-h">
              <ul>
                {recent.map((p) => (
                  <PostLine key={p.id} p={p} />
                ))}
              </ul>
            </Panel>
          )}
        </aside>
      </div>
    </>
  );
}
