import { requireSiteAccount } from "@/lib/server/comp/gate";
import type { Metadata } from "next";
import { CopyLink } from "@/components/comp/CopyLink";
import { TeamLive } from "@/components/comp/TeamLive";
import { teamColor } from "@/lib/comp/ui";
import { query } from "@/lib/server/db";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession, getSettings } from "@/lib/server/comp/core";
import { getMyTeamForUser, TEAM_STATUS_LABEL, type TeamStatus } from "@/lib/server/comp/membership";
import { teamLiveState } from "@/lib/server/comp/live";
import { signOutTeam } from "../actions";

export const metadata: Metadata = { title: "Team dashboard", robots: { index: false } };

export default async function TeamDashboard({ searchParams }: { searchParams: Promise<{ welcome?: string; entered?: string }> }) {
  const { user } = await requireSiteAccount("/competition/team");
  const { welcome, entered } = await searchParams;
  const mine = await getMyTeamForUser(user.id);
  let s = await getSession();
  if (mine && mine.status !== "registered") return <StatusOnly teamId={mine.teamId} status={mine.status} />;
  if (mine && (s?.kind !== "member" || s.memberId !== mine.memberId)) {
    if (!entered) redirect("/api/competition/enter");
    s = null;
  }
  if (!s || s.kind !== "member") {
    if (!mine) redirect("/competition/register");
    return (
      <section className="page py-24">
        <h1 className="text-4xl font-black">We couldn&rsquo;t open your team dashboard</h1>
        <p className="mt-4 max-w-lg text-pop-muted">Please allow cookies for this site and try again.</p>
        <Link href="/api/competition/enter" className="pop-btn pop-btn-ink mt-8">Try again</Link>
      </section>
    );
  }
  const settings = await getSettings();
  const siteNotices = await query<{ id: number; title: string; body: string; link: string }>(
    "select id, title, body, link from site_announcements where active and placement in ('competition','all') order by created_at desc limit 5",
  ).catch(() => []);
  const team = (await query<{ id: string; name: string; grade: string; color: number; join_key: string; created_at: Date; access_granted_at: Date | null; team_code: string | null }>(
    "select id, name, grade, color, join_key, created_at, access_granted_at, team_code from comp_teams where id = $1",
    [s.teamId],
  ))[0];
  const members = await query<{ id: string; full_name: string; is_leader: boolean }>("select id, full_name, is_leader from comp_members where team_id = $1 order by position", [s.teamId]);
  const titles = Object.fromEntries((await query<{ round_number: number; title: string }>("select round_number, title from comp_cases")).map((c) => [c.round_number, c.title]));
  const live = await teamLiveState(s.teamId);
  const color = teamColor(team.color);

  return (
    <div className="page py-10 md:py-14">
      {welcome && (
        <div role="status" className="pop-in mb-8 flex items-center gap-4 rounded-[28px] bg-pop-teal p-5 text-pop-ink md:p-6">
          <span aria-hidden="true" className="text-3xl">🎉</span>
          <div>
            <p className="text-xl font-black">Welcome, {team.name}! You&rsquo;re registered.</p>
            <p className="font-medium">Share the invite link below with your teammates so they can open this dashboard too.</p>
          </div>
        </div>
      )}

      <header className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="flex items-center gap-5">
          <span aria-hidden="true" className="flex h-20 w-20 items-center justify-center rounded-[24px] text-4xl font-black text-pop-ink shadow-lg" style={{ background: color }}>
            {team.name[0]?.toUpperCase()}
          </span>
          <div>
            <p className="pop-label">
              Team ID <span data-testid="team-code" className="font-mono text-pop-ink">{team.team_code ?? "—"}</span> · Grade {team.grade}
            </p>
            <h1 className="text-4xl font-black tracking-tight md:text-5xl">{team.name}</h1>
            <p className="mt-1 font-semibold text-pop-muted">
              Signed in as {s.name}
              {s.isLeader ? " · Team leader" : ""}
            </p>
          </div>
        </div>
        <form action={signOutTeam}>
          <button type="submit" className="pop-btn pop-btn-ghost min-h-11 px-5 text-sm">
            Sign out on this device
          </button>
        </form>
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        <section aria-labelledby="members" className="pop-card p-6 lg:col-span-8">
          <h2 id="members" className="pop-label">
            Team members
          </h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-3">
            {members.map((m, i) => (
              <li key={m.id} className="flex items-center gap-3 rounded-2xl bg-pop-cream p-3">
                <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-black" style={{ background: teamColorFor(team.color, i) }}>
                  {m.full_name[0]}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-bold">{m.full_name}</span>
                  <span className="text-xs font-semibold text-pop-muted">{m.is_leader ? "Team leader ✦" : "Member"}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="status" className="pop-card p-6 lg:col-span-4">
          <h2 id="status" className="pop-label">
            Status
          </h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-pop-muted">Registration</dt><dd className="font-bold text-pop-teal-ink">Registered ✓</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-pop-muted">Registered</dt><dd className="font-bold">{team.created_at.toLocaleDateString()}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-pop-muted">Competition access</dt><dd className="font-bold">{live.access ? "Unlocked" : "Code needed on the day"}</dd></div>
          </dl>
          <div className="mt-5 rounded-2xl bg-pop-cream p-4">
            <p className="text-sm font-bold">Invite your teammates</p>
            <p className="mt-1 text-xs text-pop-muted">Private link: only share it with your team.</p>
            <div className="mt-3">
              <CopyLink path={`/competition/join/${team.id}?k=${team.join_key}`} />
            </div>
          </div>
        </section>
      </div>

      {settings.results_published && (
        <Link href="/competition/results" className="mt-6 flex items-center justify-between rounded-[28px] bg-pop-yellow p-5 font-black text-pop-ink">
          The results are published. See the leaderboard <span aria-hidden="true">→</span>
        </Link>
      )}

      {siteNotices.length > 0 && (
        <section aria-labelledby="notices" className="pop-card mt-6 p-6">
          <h2 id="notices" className="pop-label">From the institute</h2>
          <ul className="mt-3 space-y-3">
            {siteNotices.map((n) => (
              <li key={n.id}>
                <p className="font-bold">{n.title}</p>
                {n.body && <p className="text-sm text-pop-muted">{n.body}</p>}
                {n.link && <Link href={n.link} className="text-sm font-semibold underline underline-offset-4">Read more</Link>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="how" className="pop-card mt-6 p-6">
        <h2 id="how" className="pop-label">How the day works</h2>
        <ol className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <li><span className="font-bold">1. Enter the code.</span> On the day, the organizers announce a competition code. Any team member can enter it below.</li>
          <li><span className="font-bold">2. Open the case.</span> Each case unlocks when the organizers start it. You have {Math.round(settings.discussion_seconds / 60)} minutes to discuss.</li>
          <li><span className="font-bold">3. Work together.</span> Use the shared workspace. Everyone in your team sees the same notes.</li>
          <li><span className="font-bold">4. Submit and present.</span> The team leader submits the recommendation and presents it to the judges.</li>
        </ol>
      </section>

      <div className="mt-6">
        <TeamLive initial={live} titles={titles} isLeader={s.isLeader} />
      </div>
    </div>
  );
}

const STATUS_TEXT: Record<Exclude<TeamStatus, "registered">, string> = {
  pending: "The organizers review every registration. You will get a notification as soon as your team is approved.",
  waitlist: "All team places are taken. Your team is on the waiting list and moves up automatically if a place becomes free; you will be notified.",
  rejected: "The organizers could not accept this registration. If you think this is a mistake, contact the institute.",
  removed: "This team was removed from the competition.",
};

async function StatusOnly({ teamId, status }: { teamId: string; status: Exclude<TeamStatus, "registered"> }) {
  const t = (await query<{ name: string; team_code: string | null; grade: string; join_key: string; created_at: Date }>(
    "select name, team_code, grade, join_key, created_at from comp_teams where id = $1",
    [teamId],
  ))[0];
  const members = await query<{ id: string; full_name: string; is_leader: boolean; linked: boolean }>(
    "select id, full_name, is_leader, user_id is not null linked from comp_members where team_id = $1 order by position",
    [teamId],
  );
  return (
    <div className="page py-10 md:py-14">
      <p className="pop-label">
        Team ID <span data-testid="team-code" className="font-mono text-pop-ink">{t.team_code ?? "—"}</span> · Grade {t.grade}
      </p>
      <h1 className="mt-1 text-4xl font-black tracking-tight md:text-5xl">{t.name}</h1>
      <div role="status" className="mt-8 rounded-[28px] bg-pop-yellow p-6 text-pop-ink">
        <p className="text-sm font-bold uppercase tracking-[0.14em]">Registration status</p>
        <p data-testid="team-status" className="mt-1 text-3xl font-black">{TEAM_STATUS_LABEL[status]}</p>
        <p className="mt-2 max-w-2xl font-medium">{STATUS_TEXT[status]}</p>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <section aria-labelledby="m" className="pop-card p-6 lg:col-span-8">
          <h2 id="m" className="pop-label">Team members</h2>
          <ul className="mt-4 space-y-2">
            {members.map((m) => (
              <li key={m.id} className="font-semibold">
                {m.full_name}
                {m.is_leader ? " · Team leader" : ""}
                <span className="ml-2 text-xs text-pop-muted">{m.linked ? "account linked" : "not joined yet"}</span>
              </li>
            ))}
          </ul>
        </section>
        {status !== "rejected" && status !== "removed" && (
          <section aria-labelledby="inv" className="pop-card p-6 lg:col-span-4">
            <h2 id="inv" className="pop-label">Invite your teammates</h2>
            <p className="mt-1 text-xs text-pop-muted">Private link: only share it with your team.</p>
            <div className="mt-3">
              <CopyLink path={`/competition/join/${teamId}?k=${t.join_key}`} />
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function teamColorFor(base: number, i: number) {
  return teamColor(base + i * 3);
}
