import "server-only";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { pool, query } from "../db";

/* ------------------------------------------------------------------ *
 * Feature switch
 * ------------------------------------------------------------------ */
export const compEnabled = () => Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL);
export const organizerConfigured = () => Boolean(process.env.ORGANIZER_PASSWORD && process.env.ORGANIZER_PASSWORD.length >= 10);

/* ------------------------------------------------------------------ *
 * Hashing helpers
 * ------------------------------------------------------------------ */
const pepper = () => process.env.COMP_PEPPER || process.env.BETTER_AUTH_SECRET || "srei-competition-local-pepper";
export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export const token = (bytes = 32) => randomBytes(bytes).toString("base64url");

export function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = scryptSync(password, salt, 32);
  return `scrypt$${salt.toString("base64url")}$${key.toString("base64url")}`;
}
export function verifyPassword(password: string, stored: string) {
  const [, s, k] = stored.split("$");
  if (!s || !k) return false;
  const key = scryptSync(password, Buffer.from(s, "base64url"), 32);
  const want = Buffer.from(k, "base64url");
  return want.length === key.length && timingSafeEqual(key, want);
}
function safeEqual(a: string, b: string) {
  const x = Buffer.from(sha256(a)), y = Buffer.from(sha256(b));
  return timingSafeEqual(x, y);
}

/** Competition codes are compared in normalized form (case and spaces ignored). */
export const normalizeCode = (c: string) => c.toUpperCase().replace(/\s+/g, "");
export const hashCode = (c: string) => sha256(`${pepper()}:code:${normalizeCode(c)}`);
export const hashJoinKey = (k: string) => sha256(`${pepper()}:join:${k}`);
export const teamNameKey = (n: string) => n.trim().toLowerCase().replace(/\s+/g, " ");

/* ------------------------------------------------------------------ *
 * Sessions (httpOnly cookie, token hash stored server-side)
 * ------------------------------------------------------------------ */
const COOKIE = "srei_comp";
const DAYS = 14;

export type Session =
  | { kind: "member"; memberId: string; teamId: string; isLeader: boolean; name: string }
  | { kind: "judge"; judgeId: string; name: string }
  | { kind: "organizer"; judgeId: string; name: string };

export async function startSession(s: { kind: "member"; memberId: string } | { kind: "judge" | "organizer"; judgeId: string }) {
  const t = token();
  await query(
    `insert into comp_sessions (token_hash, kind, member_id, judge_id, expires_at) values ($1,$2,$3,$4, now() + ($5 || ' days')::interval)`,
    [sha256(t), s.kind, s.kind === "member" ? s.memberId : null, s.kind !== "member" ? s.judgeId : null, String(DAYS)],
  );
  (await cookies()).set(COOKIE, t, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DAYS * 86400,
  });
}

export async function endSession() {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (t) await query("delete from comp_sessions where token_hash = $1", [sha256(t)]);
  jar.delete(COOKIE);
}

export async function getSession(): Promise<Session | null> {
  if (!compEnabled()) return null;
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  const rows = await query<{
    kind: Session["kind"]; member_id: string | null; judge_id: string | null;
    team_id: string | null; is_leader: boolean | null; member_name: string | null; judge_name: string | null; team_status: string | null; judge_active: boolean | null;
  }>(
    `select s.kind, s.member_id, s.judge_id, m.team_id, m.is_leader, m.full_name member_name, j.name judge_name, t.status team_status, j.active judge_active
       from comp_sessions s
       left join comp_members m on m.id = s.member_id
       left join comp_teams t on t.id = m.team_id
       left join comp_judges j on j.id = s.judge_id
      where s.token_hash = $1 and s.expires_at > now()`,
    [sha256(t)],
  );
  const r = rows[0];
  if (!r) return null;
  if (r.kind === "member") {
    if (!r.member_id || r.team_status !== "registered") return null;
    return { kind: "member", memberId: r.member_id, teamId: r.team_id!, isLeader: Boolean(r.is_leader), name: r.member_name! };
  }
  if (!r.judge_id || r.judge_active === false) return null;
  return { kind: r.kind, judgeId: r.judge_id, name: r.judge_name! } as Session;
}

export async function requireMember() {
  const s = await getSession();
  if (!s || s.kind !== "member") redirect("/competition/team");
  return s;
}
export async function requireOrganizer() {
  const s = await getSession();
  if (!s || s.kind !== "organizer") redirect("/competition/organizer/login");
  return s;
}
export async function requireJudge() {
  const s = await getSession();
  if (!s || (s.kind !== "judge" && s.kind !== "organizer")) redirect("/competition/judge/login");
  return s;
}

/** The organizer logs in with ORGANIZER_PASSWORD and is also a judge ("Organizer"). */
export async function organizerLogin(password: string) {
  if (!organizerConfigured()) return false;
  if (!safeEqual(password, process.env.ORGANIZER_PASSWORD!)) return false;
  await startOrganizerSession();
  return true;
}

/** Opens the organizer panel for this browser. Call only after the caller is verified (organizer password or an elevated site admin). */
export async function startOrganizerSession() {
  const rows = await query<{ id: string }>(
    `insert into comp_judges (name, username, password_hash) values ('Organizer', 'organizer', 'organizer-env-password')
     on conflict (username) do update set active = true returning id`,
  );
  await startSession({ kind: "organizer", judgeId: rows[0].id });
}

export async function judgeLogin(username: string, password: string) {
  const rows = await query<{ id: string; password_hash: string; active: boolean }>(
    "select id, password_hash, active from comp_judges where username = $1 and username <> 'organizer'",
    [username.trim().toLowerCase()],
  );
  const j = rows[0];
  if (!j || !j.active || !verifyPassword(password, j.password_hash)) return false;
  await startSession({ kind: "judge", judgeId: j.id });
  return true;
}

/* ------------------------------------------------------------------ *
 * Settings & round state
 * ------------------------------------------------------------------ */
export type Settings = {
  name: string; event_date: string; max_teams: number; registration_open: boolean;
  code_active: boolean; code_required: boolean; has_code: boolean;
  status: "setup" | "live" | "paused" | "ended";
  discussion_seconds: number; presentation_minutes: number; lock_workspace_at_time_up: boolean;
  results_finalized: boolean; results_published: boolean; require_approval: boolean;
};

export async function getSettings(): Promise<Settings> {
  const r = (await query<Settings & { access_code_hash: string | null }>("select *, access_code_hash is not null as has_code from comp_settings where id = 1"))[0];
  const { access_code_hash: _h, ...rest } = r as Settings & { access_code_hash?: string | null };
  void _h;
  return rest as Settings;
}

export type RoundRow = { round_number: number; stage: Stage; timer_ends_at: Date | null; paused_remaining_ms: number | null; presentation_ends_at: Date | null };
export type Stage = "locked" | "unlocked" | "discussion" | "presentation" | "completed";

export type RoundView = {
  round: number;
  stage: Stage;
  timer: { state: "idle" | "running" | "paused" | "over"; endsAt: string | null; remainingMs: number };
  presentationEndsAt: string | null;
};

export async function getRounds(settings?: Settings): Promise<RoundView[]> {
  const s = settings ?? (await getSettings());
  const rows = await query<RoundRow>("select * from comp_rounds order by round_number");
  const now = Date.now();
  return rows.map((r) => {
    let timer: RoundView["timer"];
    if (r.stage !== "discussion") {
      timer = { state: r.stage === "presentation" || r.stage === "completed" ? "over" : "idle", endsAt: null, remainingMs: r.stage === "unlocked" ? s.discussion_seconds * 1000 : 0 };
    } else if (r.paused_remaining_ms != null) {
      timer = { state: "paused", endsAt: null, remainingMs: r.paused_remaining_ms };
    } else if (r.timer_ends_at) {
      const left = r.timer_ends_at.getTime() - now;
      timer = left > 0 ? { state: "running", endsAt: r.timer_ends_at.toISOString(), remainingMs: left } : { state: "over", endsAt: r.timer_ends_at.toISOString(), remainingMs: 0 };
    } else {
      timer = { state: "idle", endsAt: null, remainingMs: s.discussion_seconds * 1000 };
    }
    return { round: r.round_number, stage: r.stage, timer, presentationEndsAt: r.presentation_ends_at?.toISOString() ?? null };
  });
}

/** The round teams are working on now (the first round that isn't locked or completed), or null. */
export function activeRound(rounds: RoundView[]) {
  return rounds.find((r) => r.stage === "discussion" || r.stage === "presentation") ?? rounds.find((r) => r.stage === "unlocked") ?? null;
}

/** May this team edit its workspace for this round right now? */
export function workspaceEditable(r: RoundView, s: Settings) {
  if (s.status !== "live") return false;
  if (r.stage !== "discussion") return false;
  if (r.timer.state === "idle") return false;
  if (r.timer.state === "over" && s.lock_workspace_at_time_up) return false;
  return true;
}

/** May the team leader submit for this round right now? */
export function submissionOpen(r: RoundView, s: Settings) {
  if (s.status !== "live") return false;
  if (r.stage === "presentation") return !r.presentationEndsAt || new Date(r.presentationEndsAt).getTime() > Date.now();
  return r.stage === "discussion" && r.timer.state !== "idle";
}

/** Has this team been let into the competition (code entered, or code not required)? */
export async function teamHasAccess(teamId: string, s?: Settings) {
  const settings = s ?? (await getSettings());
  if (!settings.code_required) return true;
  const r = await query<{ ok: boolean }>("select access_granted_at is not null ok from comp_teams where id = $1", [teamId]);
  return Boolean(r[0]?.ok);
}

export { pool };
