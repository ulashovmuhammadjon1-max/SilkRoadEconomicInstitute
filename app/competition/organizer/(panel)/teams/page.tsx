import type { Metadata } from "next";
import { TeamRow, type TeamInfo } from "@/components/comp/org/TeamRow";
import { query } from "@/lib/server/db";
import { getRounds, getSettings } from "@/lib/server/comp/core";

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
  return (
    <div>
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
