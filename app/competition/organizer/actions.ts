"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { pool, query } from "@/lib/server/db";
import { rateLimit } from "@/lib/server/ratelimit";
import {
  endSession,
  getSettings,
  hashCode,
  hashPassword,
  normalizeCode,
  organizerLogin,
  requireOrganizer,
  teamNameKey,
  token,
} from "@/lib/server/comp/core";
import { computeResults } from "@/lib/server/comp/results";
import { CRITERIA } from "@/lib/comp/ui";
import { notifyParticipants, promoteWaitlist, setTeamStatus } from "@/lib/server/comp/registrations";

export type Result = { ok: boolean; message?: string; code?: string };
const done = (message?: string): Result => {
  revalidatePath("/competition", "layout");
  return { ok: true, message };
};
const fail = (message: string): Result => ({ ok: false, message });
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/* ------------------------------ auth ------------------------------ */

export async function loginOrganizer(_: Result, f: FormData): Promise<Result> {
  if (!(await rateLimit("comp-org-login", 6, 60))) return fail("Too many attempts. Wait a minute.");
  const ok = await organizerLogin(str(f, "password"));
  if (!ok) return fail(process.env.ORGANIZER_PASSWORD ? "Wrong password." : "Organizer access isn't configured yet (ORGANIZER_PASSWORD).");
  redirect("/competition/organizer");
}

export async function logoutOrganizer() {
  await endSession();
  redirect("/competition");
}

/* --------------------------- competition --------------------------- */

export async function setStatus(status: "setup" | "live" | "paused" | "ended"): Promise<Result> {
  await requireOrganizer();
  const client = await pool.connect();
  try {
    await client.query("begin");
    if (status === "paused") {
      // freeze running timers
      await client.query(
        `update comp_rounds set paused_remaining_ms = greatest(0, floor(extract(epoch from (timer_ends_at - now())) * 1000))::int, timer_ends_at = null, updated_at = now()
          where stage = 'discussion' and timer_ends_at is not null and timer_ends_at > now()`,
      );
    }
    if (status === "live") {
      // resume frozen timers
      await client.query(
        `update comp_rounds set timer_ends_at = now() + (paused_remaining_ms || ' milliseconds')::interval, paused_remaining_ms = null, updated_at = now()
          where stage = 'discussion' and paused_remaining_ms is not null`,
      );
    }
    await client.query("update comp_settings set status = $1, updated_at = now() where id = 1", [status]);
    await client.query("commit");
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
  return done(`Competition is now ${status}.`);
}

export async function resetCompetition(confirm: string, alsoTeams: boolean): Promise<Result> {
  await requireOrganizer();
  if (confirm !== "RESET") return fail('Type RESET to confirm.');
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("delete from comp_certificates");
    await client.query("delete from comp_scores");
    await client.query("delete from comp_submissions");
    await client.query("delete from comp_workspaces");
    await client.query("delete from comp_announcements");
    await client.query("update comp_rounds set stage='locked', timer_ends_at=null, paused_remaining_ms=null, presentation_ends_at=null, updated_at=now()");
    await client.query("update comp_settings set status='setup', results_finalized=false, results_published=false, code_active=false, updated_at=now() where id=1");
    if (alsoTeams) await client.query("delete from comp_teams");
    else await client.query("update comp_teams set access_granted_at = null");
    await client.query("commit");
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
  return done(alsoTeams ? "Everything was reset, including all teams." : "Competition reset. Teams were kept.");
}

/* ---------------------------- access code ---------------------------- */

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I

export async function generateCode(): Promise<Result> {
  await requireOrganizer();
  const code = "ECON-" + Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  await query("update comp_settings set access_code_hash = $1, updated_at = now() where id = 1", [hashCode(code)]);
  revalidatePath("/competition", "layout");
  return { ok: true, code, message: "New code saved. It is shown only now: write it down or present it." };
}

export async function setCode(code: string): Promise<Result> {
  await requireOrganizer();
  const n = normalizeCode(code);
  if (!/^[A-Z0-9-]{4,24}$/.test(n)) return fail("Use 4–24 letters, digits or dashes.");
  await query("update comp_settings set access_code_hash = $1, updated_at = now() where id = 1", [hashCode(n)]);
  revalidatePath("/competition", "layout");
  return { ok: true, code: n, message: "Code saved." };
}

export async function setCodeFlags(active: boolean, required: boolean): Promise<Result> {
  await requireOrganizer();
  const s = await getSettings();
  if (active && required && !s.has_code) return fail("Generate or set a code first.");
  await query("update comp_settings set code_active = $1, code_required = $2, updated_at = now() where id = 1", [active, required]);
  return done();
}

export async function setTeamAccess(teamId: string | "all", grant: boolean): Promise<Result> {
  await requireOrganizer();
  const sql = `update comp_teams set access_granted_at = ${grant ? "coalesce(access_granted_at, now())" : "null"}`;
  if (teamId === "all") await query(sql);
  else await query(`${sql} where id = $1`, [teamId]);
  return done(grant ? "Access granted." : "Access reset.");
}

/* ------------------------------ rounds ------------------------------ */

async function rounds() {
  return query<{ round_number: number; stage: string; timer_ends_at: Date | null; paused_remaining_ms: number | null }>("select * from comp_rounds order by round_number");
}

export async function roundAction(round: number, action: "unlock" | "start" | "pause" | "resume" | "add" | "end" | "extend" | "complete" | "relock", seconds = 60): Promise<Result> {
  await requireOrganizer();
  if (![1, 2, 3].includes(round)) return fail("Unknown case.");
  const s = await getSettings();
  const all = await rounds();
  const r = all.find((x) => x.round_number === round)!;
  const others = all.filter((x) => x.round_number !== round);
  switch (action) {
    case "unlock": {
      if (r.stage !== "locked") return fail("This case is already open.");
      if (others.some((x) => ["unlocked", "discussion", "presentation"].includes(x.stage))) return fail("Finish the current case first.");
      if (round > 1 && all[round - 2].stage !== "completed") return fail(`Complete Case 0${round - 1} first.`);
      await query("update comp_rounds set stage='unlocked', updated_at=now() where round_number=$1", [round]);
      await notifyParticipants(`Case 0${round} is now open`, "Open your team page to read the case before the timer starts.");
      return done(`Case 0${round} unlocked.`);
    }
    case "start": {
      if (r.stage !== "unlocked") return fail("Unlock the case first.");
      if (s.status !== "live") return fail("Start the competition (set it Live) first.");
      await query(`update comp_rounds set stage='discussion', timer_ends_at = now() + ($2 || ' seconds')::interval, paused_remaining_ms = null, updated_at=now() where round_number=$1`, [round, String(s.discussion_seconds)]);
      return done(`Case 0${round} timer started.`);
    }
    case "pause": {
      if (r.stage !== "discussion" || !r.timer_ends_at) return fail("The timer isn't running.");
      await query(
        `update comp_rounds set paused_remaining_ms = greatest(0, floor(extract(epoch from (timer_ends_at - now())) * 1000))::int, timer_ends_at = null, updated_at=now() where round_number=$1`,
        [round],
      );
      return done("Timer paused.");
    }
    case "resume": {
      if (r.stage !== "discussion" || r.paused_remaining_ms == null) return fail("The timer isn't paused.");
      await query(`update comp_rounds set timer_ends_at = now() + (paused_remaining_ms || ' milliseconds')::interval, paused_remaining_ms = null, updated_at=now() where round_number=$1`, [round]);
      return done("Timer resumed.");
    }
    case "add": {
      if (r.stage !== "discussion") return fail("No discussion running.");
      const sec = Math.max(-600, Math.min(600, Math.round(seconds)));
      await query(
        `update comp_rounds set
           timer_ends_at = case when timer_ends_at is not null then greatest(now(), timer_ends_at) + ($2 || ' seconds')::interval end,
           paused_remaining_ms = case when paused_remaining_ms is not null then greatest(0, paused_remaining_ms + $3) end,
           updated_at = now() where round_number = $1`,
        [round, String(sec), sec * 1000],
      );
      return done(`${sec > 0 ? "Added" : "Removed"} ${Math.abs(sec)} seconds.`);
    }
    case "end": {
      if (r.stage !== "discussion") return fail("The discussion isn't running.");
      await query(
        `update comp_rounds set stage='presentation', timer_ends_at = least(coalesce(timer_ends_at, now()), now()), paused_remaining_ms = null,
           presentation_ends_at = now() + ($2 || ' minutes')::interval, updated_at=now() where round_number=$1`,
        [round, String(s.presentation_minutes)],
      );
      return done("Discussion ended. Presentation stage is open.");
    }
    case "extend": {
      if (r.stage !== "presentation") return fail("Presentations aren't open.");
      await query(`update comp_rounds set presentation_ends_at = greatest(coalesce(presentation_ends_at, now()), now()) + ($2 || ' seconds')::interval, updated_at=now() where round_number=$1`, [round, String(Math.max(60, seconds))]);
      return done("Submission deadline extended.");
    }
    case "complete": {
      if (r.stage !== "presentation" && r.stage !== "discussion") return fail("Nothing to complete.");
      await query("update comp_rounds set stage='completed', timer_ends_at=null, paused_remaining_ms=null, presentation_ends_at = least(coalesce(presentation_ends_at, now()), now()), updated_at=now() where round_number=$1", [round]);
      return done(`Case 0${round} completed.`);
    }
    case "relock": {
      if (r.stage !== "unlocked") return fail("Only an unlocked case that hasn't started can be locked again.");
      await query("update comp_rounds set stage='locked', updated_at=now() where round_number=$1", [round]);
      return done("Case locked again.");
    }
  }
}

export async function markPresented(teamId: string, round: number, value: boolean): Promise<Result> {
  await requireOrganizer();
  const r = await query("update comp_submissions set presentation_done = $3 where team_id = $1 and round_number = $2 returning 1", [teamId, round, value]);
  if (!r.length) {
    // A team may present without having submitted in time: record an empty-but-presented row.
    if (!value) return done();
    await query(
      `insert into comp_submissions (team_id, round_number, main_problem, policy, reasoning, outcomes, limitations, presentation_done)
       values ($1,$2,'(No written submission)','(No written submission)','(No written submission)','(No written submission)','(No written submission)', true)`,
      [teamId, round],
    );
  }
  return done();
}

/* ---------------------------- announcements ---------------------------- */

export async function postAnnouncement(_: Result, f: FormData): Promise<Result> {
  await requireOrganizer();
  const title = str(f, "title").slice(0, 120);
  const body = str(f, "body").slice(0, 1000);
  if (!title) return fail("Write a short title.");
  await query("insert into comp_announcements (title, body) values ($1, $2)", [title, body]);
  await notifyParticipants(`Competition announcement: ${title}`, body);
  return done("Announcement published.");
}

export async function deleteAnnouncement(id: number): Promise<Result> {
  await requireOrganizer();
  await query("delete from comp_announcements where id = $1", [id]);
  return done();
}

/* ------------------------------- cases ------------------------------- */

export async function saveCase(_: Result, f: FormData): Promise<Result> {
  await requireOrganizer();
  const round = Number(str(f, "round"));
  if (![1, 2, 3].includes(round)) return fail("Unknown case.");
  const title = str(f, "title");
  if (title.length < 3) return fail("Give the case a title.");
  const indicators = str(f, "indicators")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const i = l.indexOf("|");
      return i === -1 ? { label: l, value: "" } : { label: l.slice(0, i).trim(), value: l.slice(i + 1).trim() };
    });
  const questions = str(f, "questions").split("\n").map((l) => l.trim()).filter(Boolean);
  await query(
    `insert into comp_cases (round_number, title, summary, background, indicators, population, challenge, questions, instructions, judging_notes, updated_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10, now())
     on conflict (round_number) do update set title=$2, summary=$3, background=$4, indicators=$5, population=$6, challenge=$7, questions=$8, instructions=$9, judging_notes=$10, updated_at=now()`,
    [round, title, str(f, "summary"), str(f, "background"), JSON.stringify(indicators), str(f, "population"), str(f, "challenge"), JSON.stringify(questions), str(f, "instructions"), str(f, "judging_notes")],
  );
  return done("Case saved.");
}

/* ------------------------------- teams ------------------------------- */

export async function updateTeam(_: Result, f: FormData): Promise<Result> {
  await requireOrganizer();
  const id = str(f, "id");
  const name = str(f, "name");
  const grade = str(f, "grade");
  const members = [1, 2, 3].map((i) => str(f, `member${i}`));
  const leader = Number(str(f, "leader"));
  if (name.length < 2 || name.length > 60) return fail("Team name must be 2–60 characters.");
  if (!grade) return fail("Grade is required.");
  if (members.some((m) => m.length < 2 || m.length > 80)) return fail("Each member needs a name (2–80 characters).");
  if (new Set(members.map((m) => m.toLowerCase())).size !== 3) return fail("Member names must be different.");
  if (![1, 2, 3].includes(leader)) return fail("Choose a leader.");
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("update comp_teams set name=$2, name_key=$3, grade=$4 where id=$1", [id, name, teamNameKey(name), grade]);
    await client.query("update comp_members set is_leader = false where team_id = $1", [id]);
    for (let i = 0; i < 3; i++) {
      await client.query("update comp_members set full_name = $3, is_leader = $4 where team_id = $1 and position = $2", [id, i + 1, members[i], leader === i + 1]);
    }
    await client.query("commit");
  } catch (e) {
    await client.query("rollback");
    if ((e as { code?: string }).code === "23505") return fail("Another team already uses that name.");
    throw e;
  } finally {
    client.release();
  }
  return done("Team updated.");
}

export async function removeTeam(id: string, confirmName: string): Promise<Result> {
  await requireOrganizer();
  const t = (await query<{ name: string }>("select name from comp_teams where id = $1", [id]))[0];
  if (!t) return fail("Team not found.");
  if (confirmName.trim() !== t.name) return fail("Type the team name exactly to confirm.");
  await query("delete from comp_teams where id = $1", [id]);
  const promoted = await promoteWaitlist();
  return done(`${t.name} was removed.${promoted ? ` ${promoted} team(s) moved up from the waiting list.` : ""}`);
}

/** Approve, wait-list or reject a team registration (form action). */
export async function decideTeam(f: FormData): Promise<void> {
  await requireOrganizer();
  const id = str(f, "team");
  const want = str(f, "decision");
  if (!/^[0-9a-f-]{36}$/.test(id) || !["registered", "waitlist", "rejected"].includes(want)) return;
  await setTeamStatus(id, want as "registered" | "waitlist" | "rejected");
  if (want === "rejected") await promoteWaitlist();
  revalidatePath("/competition", "layout");
}

export async function newInviteLink(id: string): Promise<Result> {
  await requireOrganizer();
  await query("update comp_teams set join_key = $2 where id = $1", [id, token(18)]);
  await query("delete from comp_sessions where member_id in (select id from comp_members where team_id = $1)", [id]);
  return done("New invite link created. Old links and sessions no longer work.");
}

/* ------------------------------- judges ------------------------------- */

export async function createJudge(_: Result, f: FormData): Promise<Result> {
  await requireOrganizer();
  const name = str(f, "name");
  const username = str(f, "username").toLowerCase();
  const password = str(f, "password");
  if (name.length < 2) return fail("Enter the judge's name.");
  if (!/^[a-z0-9._-]{3,32}$/.test(username) || username === "organizer") return fail("Username: 3–32 lowercase letters, digits, dots, dashes.");
  if (password.length < 10) return fail("Password: at least 10 characters.");
  try {
    await query("insert into comp_judges (name, username, password_hash) values ($1,$2,$3)", [name, username, hashPassword(password)]);
  } catch (e) {
    if ((e as { code?: string }).code === "23505") return fail("That username is taken.");
    throw e;
  }
  return done(`Judge account created for ${name}.`);
}

export async function setJudgeActive(id: string, active: boolean): Promise<Result> {
  await requireOrganizer();
  await query("update comp_judges set active = $2 where id = $1 and username <> 'organizer'", [id, active]);
  if (!active) await query("delete from comp_sessions where judge_id = $1", [id]);
  return done();
}

export async function resetJudgePassword(id: string, password: string): Promise<Result> {
  await requireOrganizer();
  if (password.length < 10) return fail("Password: at least 10 characters.");
  await query("update comp_judges set password_hash = $2 where id = $1 and username <> 'organizer'", [id, hashPassword(password)]);
  await query("delete from comp_sessions where judge_id = $1", [id]);
  return done("Password changed.");
}

/* ------------------------------- people ------------------------------- */

const MAGIC: [string, number[]][] = [
  ["image/png", [0x89, 0x50, 0x4e, 0x47]],
  ["image/jpeg", [0xff, 0xd8, 0xff]],
  ["image/webp", [0x52, 0x49, 0x46, 0x46]],
];
async function storeImage(file: File | null, isPublic: boolean) {
  if (!file || file.size === 0) return null;
  if (file.size > 1_500_000) throw new Error("Image too large (max 1.5 MB).");
  const buf = Buffer.from(await file.arrayBuffer());
  const mime = MAGIC.find(([, sig]) => sig.every((b, i) => buf[i] === b))?.[0];
  if (!mime) throw new Error("Use a PNG, JPEG or WebP image.");
  const r = await query<{ id: string }>("insert into comp_images (mime, data, is_public) values ($1,$2,$3) returning id", [mime, buf, isPublic]);
  return r[0].id;
}

export async function savePerson(_: Result, f: FormData): Promise<Result> {
  await requireOrganizer();
  const id = str(f, "id");
  const kind = str(f, "kind") === "judge" ? "judge" : "founder";
  const name = str(f, "name");
  const title = str(f, "title").slice(0, 120);
  if (name.length < 2) return fail("Enter a name.");
  try {
    const photo = await storeImage(f.get("photo") as File | null, true);
    const sigFile = f.get("signature") as File | null;
    if (sigFile && sigFile.size > 0 && sigFile.type === "image/webp") throw new Error("Upload the signature as PNG or JPEG.");
    const signature = await storeImage(sigFile, false);
    if (id) {
      await query(
        `update comp_people set name=$2, title=$3, kind=$4, photo_id = coalesce($5, photo_id), signature_id = coalesce($6, signature_id) where id=$1`,
        [id, name, title, kind, photo, signature],
      );
    } else {
      await query("insert into comp_people (kind, name, title, photo_id, signature_id, sort) values ($1,$2,$3,$4,$5, (select coalesce(max(sort),0)+1 from comp_people))", [kind, name, title, photo, signature]);
    }
  } catch (e) {
    return fail((e as Error).message);
  }
  return done("Saved.");
}

export async function deletePerson(id: string): Promise<Result> {
  await requireOrganizer();
  await query("delete from comp_people where id = $1", [id]);
  return done();
}

/* ------------------------------ settings ------------------------------ */

export async function saveSettings(_: Result, f: FormData): Promise<Result> {
  await requireOrganizer();
  const name = str(f, "name");
  const date = str(f, "event_date");
  const maxTeams = Number(str(f, "max_teams"));
  const minutes = Number(str(f, "discussion_minutes"));
  const pres = Number(str(f, "presentation_minutes"));
  if (name.length < 3) return fail("Enter the competition name.");
  if (!date) return fail("Enter the competition date.");
  if (!Number.isInteger(maxTeams) || maxTeams < 1 || maxTeams > 50) return fail("Teams: 1–50.");
  if (!(minutes >= 1 && minutes <= 120)) return fail("Discussion: 1–120 minutes.");
  if (!Number.isInteger(pres) || pres < 1 || pres > 240) return fail("Presentation window: 1–240 minutes.");
  await query(
    `update comp_settings set name=$1, event_date=$2, max_teams=$3, discussion_seconds=$4, presentation_minutes=$5, registration_open=$6, lock_workspace_at_time_up=$7, updated_at=now() where id=1`,
    [name, date, maxTeams, Math.round(minutes * 60), pres, f.get("registration_open") === "on", f.get("lock_workspace_at_time_up") === "on"],
  );
  return done("Settings saved.");
}

/** Scoring categories: a label and maximum points for each of the five fixed categories (0 = not used). */
export async function saveCriteria(_: Result, f: FormData): Promise<Result> {
  await requireOrganizer();
  const s = await getSettings();
  if (s.results_finalized) return fail("Results are finalized: reopen them before changing the scoring.");
  const list = [];
  for (const c of CRITERIA) {
    const label = str(f, `label_${c.key}`).slice(0, 80);
    const max = Number(str(f, `max_${c.key}`));
    if (!Number.isInteger(max) || max < 0 || max > 100) return fail(`${label || c.label}: points must be a whole number from 0 to 100.`);
    if (max > 0 && label.length < 2) return fail("Give every category in use a name.");
    list.push({ key: c.key, label: label || c.label, max });
  }
  const total = list.reduce((a, b) => a + b.max, 0);
  if (total === 0) return fail("At least one category needs points.");
  const over = await query<{ n: string }>(
    `select count(*) n from comp_scores where ${list.map((c) => `${c.key} > ${c.max}`).join(" or ")}`,
  );
  if (Number(over[0].n) > 0) return fail("Some saved scores are higher than the new maximum. Ask the judges to adjust them first.");
  await query("update comp_settings set criteria = $1, updated_at = now() where id = 1", [JSON.stringify(list)]);
  return done(`Scoring saved. Each case is now scored out of ${total}.`);
}

/* ------------------------------ results ------------------------------ */

export async function setResults(finalized: boolean, published: boolean): Promise<Result> {
  await requireOrganizer();
  if (published && !finalized) return fail("Finalize the results before publishing.");
  if (finalized) {
    const res = await computeResults();
    if (!res.length || res.every((r) => r.rounds.every((x) => x === null))) return fail("There are no scores yet.");
  }
  const before = await getSettings();
  await query("update comp_settings set results_finalized = $1, results_published = $2, updated_at = now() where id = 1", [finalized, published]);
  if (published && !before.results_published) await notifyParticipants("The competition results are published", "See the final leaderboard.", "/competition/results");
  return done(published ? "Results are public." : finalized ? "Results finalized. Judges can no longer change scores." : "Results reopened for editing.");
}

/** Issue certificates: places 1–3 by final rank (ties share a place), plus optional participation for everyone else. */
export async function issueCertificates(participation: boolean): Promise<Result> {
  await requireOrganizer();
  const s = await getSettings();
  if (!s.results_finalized) return fail("Finalize the results first.");
  const founders = await query<{ n: string }>("select count(*) n from comp_people where kind = 'founder' and signature_id is not null");
  if (Number(founders[0].n) === 0) return fail("Upload at least one founder's signature (Founders & judges) before issuing certificates.");
  const res = await computeResults();
  const award = (rank: number) => (rank === 1 ? "first" : rank === 2 ? "second" : rank === 3 ? "third" : null);
  let count = 0;
  for (const r of res) {
    const a = award(r.rank) ?? (participation ? "participation" : null);
    if (!a) continue;
    const members = await query<{ id: string }>("select id from comp_members where team_id = $1", [r.teamId]);
    for (const m of members) {
      await query("delete from comp_certificates where member_id = $1", [m.id]);
      const number = `SREI-ECC-${new Date().getUTCFullYear()}-${token(5).toUpperCase().replace(/[^A-Z0-9]/g, "X").slice(0, 6)}`;
      await query("insert into comp_certificates (member_id, award, number) values ($1,$2,$3)", [m.id, a, number]);
      count++;
    }
  }
  return done(`${count} certificates issued.`);
}
