import "server-only";
import { notify, notifyMany } from "../member";
import { pool, query } from "../db";
import { registeredUserIds, teamUserIds, TEAM_STATUS_LABEL, type TeamStatus } from "./membership";

/**
 * Changes a team's registration status (organizer/admin decisions) and tells
 * its members. Approving respects the team limit: if no place is free, the team
 * goes to the waiting list instead.
 */
export async function setTeamStatus(teamId: string, want: "registered" | "waitlist" | "rejected"): Promise<{ ok: boolean; message: string; status?: TeamStatus }> {
  const client = await pool.connect();
  let status: TeamStatus = want;
  let name = "";
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(7020262)");
    const t = (await client.query("select name, status from comp_teams where id = $1 for update", [teamId])).rows[0];
    if (!t || t.status === "removed") throw new Error("not-found");
    name = t.name;
    if (want === "registered" && t.status !== "registered") {
      const s = (await client.query("select max_teams from comp_settings where id = 1")).rows[0];
      const n = Number((await client.query("select count(*) from comp_teams where status = 'registered'")).rows[0].count);
      if (n >= s.max_teams) status = "waitlist";
    }
    await client.query("update comp_teams set status = $2 where id = $1", [teamId, status]);
    if (status !== "registered") await client.query("delete from comp_sessions where member_id in (select id from comp_members where team_id = $1)", [teamId]);
    await client.query("commit");
  } catch (e) {
    await client.query("rollback");
    if ((e as Error).message === "not-found") return { ok: false, message: "Team not found." };
    throw e;
  } finally {
    client.release();
  }
  const text: Record<string, string> = {
    registered: "Your team is registered for the Case Competition. Open your team page for instructions.",
    waitlist: "All team places are taken, so your team is on the waiting list. We will notify you if a place becomes free.",
    rejected: "The organizers could not accept your team's registration. Contact the institute if you have questions.",
  };
  await notifyMany(await teamUserIds(teamId), {
    category: "events",
    title: `Team ${name}: ${TEAM_STATUS_LABEL[status]}`,
    body: text[status] ?? "",
    link: "/competition/team",
  }).catch(() => {});
  const message = status === want ? `${name}: ${TEAM_STATUS_LABEL[status]}.` : `No place is free, so ${name} was put on the waiting list.`;
  return { ok: true, message, status };
}

/** Moves the earliest waiting-list team up while places are free (unless the organizers approve teams manually). */
export async function promoteWaitlist() {
  const s = (await query<{ max_teams: number; require_approval: boolean }>("select max_teams, require_approval from comp_settings where id = 1"))[0];
  if (!s || s.require_approval) return 0;
  let promoted = 0;
  for (;;) {
    const n = Number((await query<{ c: string }>("select count(*) c from comp_teams where status = 'registered'"))[0].c);
    if (n >= s.max_teams) break;
    const next = (await query<{ id: string }>("select id from comp_teams where status = 'waitlist' order by created_at limit 1"))[0];
    if (!next) break;
    const r = await setTeamStatus(next.id, "registered");
    if (r.status !== "registered") break;
    promoted++;
  }
  return promoted;
}

/** Events notification to every linked member of a registered team. */
export async function notifyParticipants(title: string, body = "", link = "/competition/team") {
  await notifyMany(await registeredUserIds(), { category: "events", title, body, link }).catch(() => {});
}

export { notify };
