import { requireSiteAccount } from "@/lib/server/comp/gate";
import type { Metadata } from "next";
import { CopyLink } from "@/components/comp/CopyLink";
import { TeamLive } from "@/components/comp/TeamLive";
import { teamColor } from "@/lib/comp/ui";
import { query } from "@/lib/server/db";
import { requireMember } from "@/lib/server/comp/core";
import { teamLiveState } from "@/lib/server/comp/live";
import { signOutTeam } from "../actions";

export const metadata: Metadata = { title: "Team dashboard", robots: { index: false } };

export default async function TeamDashboard({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  await requireSiteAccount("/competition/team");
  const s = await requireMember();
  const { welcome } = await searchParams;
  const team = (await query<{ id: string; name: string; grade: string; color: number; join_key: string; created_at: Date; access_granted_at: Date | null }>(
    "select id, name, grade, color, join_key, created_at, access_granted_at from comp_teams where id = $1",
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
            <p className="pop-label">Team dashboard · Grade {team.grade}</p>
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
            <div className="flex justify-between gap-3"><dt className="text-pop-muted">Registration</dt><dd className="font-bold text-pop-teal-ink">Confirmed ✓</dd></div>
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

      <div className="mt-6">
        <TeamLive initial={live} titles={titles} isLeader={s.isLeader} />
      </div>
    </div>
  );
}

function teamColorFor(base: number, i: number) {
  return teamColor(base + i * 3);
}
