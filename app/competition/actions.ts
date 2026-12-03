"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { registerSchema, submissionSchema, type RegisterInput } from "@/lib/comp/schemas";
import { pool, query } from "@/lib/server/db";
import { rateLimit } from "@/lib/server/ratelimit";
import { getUser } from "@/lib/server/session";
import { notify } from "@/lib/server/member";
import { getMyTeamForUser, type TeamStatus } from "@/lib/server/comp/membership";
import {
  compEnabled,
  endSession,
  getRounds,
  getSession,
  getSettings,
  hashCode,
  startSession,
  submissionOpen,
  teamHasAccess,
  teamNameKey,
  token,
} from "@/lib/server/comp/core";

export type FormResult = { ok: boolean; errors?: Record<string, string>; message?: string };

/**
 * Registers a whole team in one step (no email verification). The SREI account
 * registering becomes member 1 and the team's owner. The team gets an identifier
 * (SREI-001…) and a status: registered, awaiting approval (if the organizers
 * approve teams) or waiting list (if all places are taken).
 */
export async function registerTeam(input: RegisterInput & { website?: string }): Promise<FormResult> {
  if (!compEnabled()) return { ok: false, message: "Registration isn't open yet." };
  if (input.website) return { ok: false, message: "Please try again." }; // honeypot
  const user = await getUser();
  if (!user) return { ok: false, message: "Please sign in to your SREI account first." };
  if (!(await rateLimit("comp-register", 10, 60))) return { ok: false, message: "Too many attempts. Please wait a minute." };
  const existing = await getMyTeamForUser(user.id);
  if (existing) return { ok: false, message: `Your account is already part of team ${existing.name} (${existing.teamCode ?? ""}). Each person can be in one team only.` };
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[String(i.path[0])] ??= i.message;
    return { ok: false, errors };
  }
  const v = parsed.data;
  const client = await pool.connect();
  let memberId = "";
  let status: TeamStatus = "registered";
  let teamCode = "";
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(7020262)"); // one registration at a time: no race past the team limit
    const s = (await client.query("select max_teams, registration_open, require_approval from comp_settings where id = 1")).rows[0];
    if (!s.registration_open) throw new UserError("Registration is closed.");
    const count = Number((await client.query("select count(*) from comp_teams where status = 'registered'")).rows[0].count);
    status = s.require_approval ? "pending" : count >= s.max_teams ? "waitlist" : "registered";
    const color = Number((await client.query("select coalesce(max(color), -1) + 1 c from comp_teams")).rows[0].c);
    const next = Number(
      (await client.query(`select coalesce(max(substring(team_code from 6)::int), 0) + 1 n from comp_teams where team_code ~ '^SREI-[0-9]+$'`)).rows[0].n,
    );
    teamCode = `SREI-${String(next).padStart(3, "0")}`;
    let team;
    try {
      team = (
        await client.query(
          `insert into comp_teams (name, name_key, grade, contact_email, join_key, color, status, team_code, owner_user_id)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
          [v.teamName, teamNameKey(v.teamName), v.grade, v.email, token(18), color, status, teamCode, user.id],
        )
      ).rows[0];
    } catch (e) {
      if ((e as { code?: string; constraint?: string }).code === "23505") {
        if ((e as { constraint?: string }).constraint === "comp_teams_code_uq") throw new UserError("Please try again.");
        throw new UserError("That team name is already taken.", "teamName");
      }
      throw e;
    }
    const names = [v.member1, v.member2, v.member3];
    for (let i = 0; i < 3; i++) {
      const m = (
        await client.query(`insert into comp_members (team_id, position, full_name, is_leader, user_id) values ($1,$2,$3,$4,$5) returning id`, [
          team.id,
          i + 1,
          names[i],
          v.leader === String(i + 1),
          i === 0 ? user.id : null,
        ])
      ).rows[0];
      if (i === 0) memberId = m.id;
    }
    await client.query("commit");
  } catch (e) {
    await client.query("rollback");
    if (e instanceof UserError) return { ok: false, message: e.message, errors: e.field ? { [e.field]: e.message } : undefined };
    if ((e as { constraint?: string }).constraint === "comp_members_user_uq") return { ok: false, message: "Your account is already part of a team." };
    console.error("[comp] register failed", (e as Error).message);
    return { ok: false, message: "Something went wrong. Please try again." };
  } finally {
    client.release();
  }
  const statusLine =
    status === "registered" ? "Your team is registered." : status === "pending" ? "Your registration is awaiting approval by the organizers." : "All places are taken, so your team is on the waiting list.";
  await notify(user.id, {
    category: "account",
    title: `Team ${v.teamName} (${teamCode}) registered for the Case Competition`,
    body: `${statusLine} Share the invite link on your team page with your teammates.`,
    link: "/competition/team",
  }).catch(() => {});
  if (status === "registered") {
    await startSession({ kind: "member", memberId });
    redirect("/competition/team?welcome=1");
  }
  redirect("/competition/team");
}

class UserError extends Error {
  constructor(msg: string, public field?: string) {
    super(msg);
  }
}

/** A teammate opens the team's invite link and chooses their own name; it is linked to their SREI account. */
export async function joinTeam(teamId: string, key: string, memberId: string): Promise<FormResult> {
  if (!compEnabled()) return { ok: false, message: "Not available." };
  const user = await getUser();
  if (!user) return { ok: false, message: "Please sign in to your SREI account first." };
  if (!(await rateLimit("comp-join", 20, 60))) return { ok: false, message: "Too many attempts. Please wait a minute." };
  const rows = await query<{ id: string; user_id: string | null; status: TeamStatus; name: string; team_code: string | null }>(
    `select m.id, m.user_id, t.status, t.name, t.team_code from comp_members m join comp_teams t on t.id = m.team_id
      where t.id = $1 and t.join_key = $2 and t.status in ('registered','pending','waitlist') and m.id = $3`,
    [teamId, key, memberId],
  );
  const row = rows[0];
  if (!row) return { ok: false, message: "This invite link isn't valid any more. Ask your team leader for the current link." };
  if (row.user_id && row.user_id !== user.id) return { ok: false, message: "That name is already linked to another account. Choose your own name." };
  const mine = await getMyTeamForUser(user.id);
  if (mine && mine.memberId !== memberId) return { ok: false, message: `Your account is already part of team ${mine.name}. Each person can be in one team only.` };
  if (!row.user_id) {
    try {
      await query("update comp_members set user_id = $1 where id = $2 and user_id is null", [user.id, memberId]);
    } catch {
      return { ok: false, message: "Your account is already part of a team." };
    }
    await notify(user.id, { category: "account", title: `You joined team ${row.name}${row.team_code ? ` (${row.team_code})` : ""}`, link: "/competition/team" }).catch(() => {});
  }
  if (row.status === "registered") await startSession({ kind: "member", memberId });
  redirect("/competition/team");
}

/** Enter the code the organizers announce. Grants access to the whole team. */
export async function enterCompetitionCode(code: string): Promise<FormResult> {
  const s = await getSession();
  if (!s || s.kind !== "member") return { ok: false, message: "Please open your team dashboard first." };
  if (!(await rateLimit(`comp-code:${s.teamId}`, 8, 60))) return { ok: false, message: "Too many tries. Wait a minute, then try again." };
  const settings = await getSettings();
  if (!settings.code_required) {
    await query("update comp_teams set access_granted_at = coalesce(access_granted_at, now()) where id = $1", [s.teamId]);
    return { ok: true };
  }
  if (!settings.code_active || !settings.has_code) return { ok: false, message: "The competition hasn't opened yet. Wait until the organizers announce the code." };
  const row = (await query<{ ok: boolean }>("select access_code_hash = $1 as ok from comp_settings where id = 1", [hashCode(code)]))[0];
  if (!row?.ok) return { ok: false, message: "That code isn't right. Check the code on screen and try again." };
  await query("update comp_teams set access_granted_at = coalesce(access_granted_at, now()) where id = $1", [s.teamId]);
  revalidatePath("/competition/team");
  return { ok: true };
}

/** The team leader submits the team's final recommendation for a round. */
export async function submitSolution(round: number, input: Record<string, string>): Promise<FormResult> {
  const s = await getSession();
  if (!s || s.kind !== "member") return { ok: false, message: "Please sign in to your team first." };
  if (!s.isLeader) return { ok: false, message: "Only the team leader can submit the final recommendation." };
  const settings = await getSettings();
  if (!(await teamHasAccess(s.teamId, settings))) return { ok: false, message: "Enter the competition code first." };
  const r = (await getRounds(settings)).find((x) => x.round === round);
  if (!r || !submissionOpen(r, settings)) return { ok: false, message: "Submissions for this case are closed." };
  const parsed = submissionSchema.safeParse(input);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[String(i.path[0])] ??= i.message;
    return { ok: false, errors };
  }
  const v = parsed.data;
  await query(
    `insert into comp_submissions (team_id, round_number, main_problem, policy, reasoning, outcomes, limitations, submitted_by)
     values ($1,$2,$3,$4,$5,$6,$7,$8)
     on conflict (team_id, round_number) do update set main_problem=$3, policy=$4, reasoning=$5, outcomes=$6, limitations=$7, submitted_by=$8, submitted_at=now()`,
    [s.teamId, round, v.main_problem, v.policy, v.reasoning, v.outcomes, v.limitations, s.memberId],
  );
  return { ok: true, message: "Submitted. You can update it until submissions close." };
}

export async function signOutTeam() {
  await endSession();
  redirect("/competition");
}
