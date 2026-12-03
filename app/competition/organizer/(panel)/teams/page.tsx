import type { Metadata } from "next";
import { TeamRow, type TeamInfo } from "@/components/comp/org/TeamRow";
import { query } from "@/lib/server/db";
import { getRounds, getSettings } from "@/lib/server/comp/core";
import { TEAM_STATUS_LABEL, type TeamStatus } from "@/lib/server/comp/membership";
import { decideTeam } from "../../actions";

export const metadata: Metadata = { title: "Organizer · Teams", robots: { index: false } };

export default async function TeamsPage() {
  const s = await getSettings();
  const rounds = await getRounds(s);
  const active = rounds.find((r) => ["unlocked", "discussion", "presentation"].includes(r.stage));
  const teams = await query<Omit<TeamInfo, "members" | "submitted" | "current"> & { created_at: Date }>(
    "select id, name, grade, contact_email email, color, created_at, access_granted_at is not null access from comp_teams where status = 'registered' order by created_at",
  );
  const members = await query<{ team_id: string; position: number; full_name: string; is_leader: boolean }>("select team_id, position, full_name, is_leader from comp_members order by position");
  const subs = await query<{ team_id: string; round_number: number }>("select team_id, round_number from comp_submissions order by round_number");
  const list: TeamInfo[] = teams.map((t) => ({
    ...t,
    created_at: t.created_at.toISOString(),
    members: members.filter((m) => m.team_id === t.id),
    submitted: subs.filter((x) => x.team_id === t.id).map((x) => x.round_number),
    current: active ? `Case 0${active.round}` : rounds.every((r) => r.stage === "completed") ? "Finished" : "Waiting",
  }));
  const waiting = await query<{ id: string; name: string; team_code: string | null; status: TeamStatus; created_at: Date }>(
    "select id, name, team_code, status, created_at from comp_teams where status in ('pending','waitlist') order by status, created_at",
  );
  return (
    <div>
      {waiting.length > 0 && (
        <section aria-labelledby="waiting-h" className="pop-card mb-6 p-6">
          <h2 id="waiting-h" className="text-xl font-black">Waiting for a decision ({waiting.length})</h2>
          <ul className="mt-3 divide-y divide-pop-line">
            {waiting.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span>
                  <span className="font-mono text-sm">{t.team_code}</span> <span className="font-bold">{t.name}</span>
                  <span className="ml-2 text-sm text-pop-muted">{TEAM_STATUS_LABEL[t.status]}</span>
                </span>
                <form action={decideTeam} className="flex flex-wrap gap-2">
                  <input type="hidden" name="team" value={t.id} />
                  <button name="decision" value="registered" className="pop-btn pop-btn-teal min-h-10 px-4 text-sm">Approve</button>
                  {t.status !== "waitlist" && <button name="decision" value="waitlist" className="pop-btn pop-btn-ghost min-h-10 px-4 text-sm">Waiting list</button>}
                  <button name="decision" value="rejected" className="pop-btn min-h-10 bg-pop-coral-ink px-4 text-sm text-white">Reject</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="font-semibold text-pop-muted">
        {list.length} of {s.max_teams} teams · {list.length * 3} participants
      </p>
      {list.length === 0 ? (
        <p className="pop-card mt-4 p-6 text-pop-muted">No teams yet. Share the registration page: /competition/register</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {list.map((t) => (
            <TeamRow key={t.id} t={t} />
          ))}
        </ul>
      )}
    </div>
  );
}
