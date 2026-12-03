"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { registerSchema, submissionSchema, type RegisterInput } from "@/lib/comp/schemas";
import { pool, query } from "@/lib/server/db";
import { rateLimit } from "@/lib/server/ratelimit";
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
 * Registers a whole team in one step — no email verification, no approval.
 * The person registering becomes member 1 and is signed in immediately.
 */
export async function registerTeam(input: RegisterInput & { website?: string }): Promise<FormResult> {
  if (!compEnabled()) return { ok: false, message: "Registration isn't open yet." };
  if (input.website) return { ok: false, message: "Please try again." }; // honeypot
  if (!(await rateLimit("comp-register", 10, 60))) return { ok: false, message: "Too many attempts. Please wait a minute." };
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[String(i.path[0])] ??= i.message;
    return { ok: false, errors };
  }
  const v = parsed.data;
  const client = await pool.connect();
  let memberId = "";
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(7020262)"); // one registration at a time: no race past the team limit
    const s = (await client.query("select max_teams, registration_open from comp_settings where id = 1")).rows[0];
    if (!s.registration_open) throw new UserError("Registration is closed.");
    const count = Number((await client.query("select count(*) from comp_teams where status = 'registered'")).rows[0].count);
    if (count >= s.max_teams) throw new UserError(`All ${s.max_teams} team places are taken.`);
    const color = Number((await client.query("select coalesce(max(color), -1) + 1 c from comp_teams")).rows[0].c);
    let team;
    try {
      team = (
        await client.query(
          `insert into comp_teams (name, name_key, grade, contact_email, join_key, color) values ($1,$2,$3,$4,$5,$6) returning id`,
          [v.teamName, teamNameKey(v.teamName), v.grade, v.email, token(18), color],
        )
      ).rows[0];
    } catch (e) {
      if ((e as { code?: string }).code === "23505") throw new UserError("That team name is already taken.", "teamName");
      throw e;
    }
    const names = [v.member1, v.member2, v.member3];
    for (let i = 0; i < 3; i++) {
      const m = (
        await client.query(`insert into comp_members (team_id, position, full_name, is_leader) values ($1,$2,$3,$4) returning id`, [
          team.id,
          i + 1,
          names[i],
          v.leader === String(i + 1),
        ])
      ).rows[0];
      if (i === 0) memberId = m.id;
    }
    await client.query("commit");
  } catch (e) {
    await client.query("rollback");
    if (e instanceof UserError) return { ok: false, message: e.message, errors: e.field ? { [e.field]: e.message } : undefined };
    console.error("[comp] register failed", (e as Error).message);
    return { ok: false, message: "Something went wrong. Please try again." };
  } finally {
    client.release();
  }
  await startSession({ kind: "member", memberId });
  redirect("/competition/team?welcome=1");
}

class UserError extends Error {
  constructor(msg: string, public field?: string) {
    super(msg);
  }
}

/** A teammate opens the team's invite link and chooses their own name. */
export async function joinTeam(teamId: string, key: string, memberId: string): Promise<FormResult> {
  if (!compEnabled()) return { ok: false, message: "Not available." };
  if (!(await rateLimit("comp-join", 20, 60))) return { ok: false, message: "Too many attempts. Please wait a minute." };
  const rows = await query<{ id: string }>(
    `select m.id from comp_members m join comp_teams t on t.id = m.team_id
      where t.id = $1 and t.join_key = $2 and t.status = 'registered' and m.id = $3`,
    [teamId, key, memberId],
  );
  if (!rows[0]) return { ok: false, message: "This invite link isn't valid any more. Ask your team leader for the current link." };
  await startSession({ kind: "member", memberId });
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
