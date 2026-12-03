import "server-only";
import { query } from "../db";

export type TeamStatus = "registered" | "pending" | "waitlist" | "rejected" | "removed";

export const TEAM_STATUS_LABEL: Record<TeamStatus, string> = {
  registered: "Registered",
  pending: "Awaiting approval",
  waitlist: "Waiting list",
  rejected: "Not accepted",
  removed: "Removed",
};

export type MyTeam = { teamId: string; memberId: string; teamCode: string | null; name: string; status: TeamStatus; isLeader: boolean };

/** The competition team this SREI account belongs to (by the account's user id), or null. */
export async function getMyTeamForUser(userId: string): Promise<MyTeam | null> {
  const r = (
    await query<{ team_id: string; member_id: string; team_code: string | null; name: string; status: TeamStatus; is_leader: boolean }>(
      `select t.id team_id, m.id member_id, t.team_code, t.name, t.status, m.is_leader
         from comp_members m join comp_teams t on t.id = m.team_id
        where m.user_id = $1 and t.status <> 'removed'
        order by t.created_at desc limit 1`,
      [userId],
    ).catch(() => [])
  )[0];
  return r ? { teamId: r.team_id, memberId: r.member_id, teamCode: r.team_code, name: r.name, status: r.status, isLeader: r.is_leader } : null;
}

/** Account ids of a team's members who have linked their SREI account. */
export async function teamUserIds(teamId: string) {
  return (await query<{ user_id: string }>("select user_id from comp_members where team_id = $1 and user_id is not null", [teamId])).map((r) => r.user_id);
}

/** Account ids of all members of registered teams. */
export async function registeredUserIds() {
  return (
    await query<{ user_id: string }>(
      "select m.user_id from comp_members m join comp_teams t on t.id = m.team_id where t.status = 'registered' and m.user_id is not null",
    )
  ).map((r) => r.user_id);
}
