import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "./auth";
import { query } from "./db";

/**
 * Administrator access. Two server-side checks, both required on every admin
 * request and every admin action:
 *
 * 1. The signed-in account's email is in the `admin_users` table. That table is
 *    changed only directly in the database; no page, API or sign-up writes it.
 * 2. The current sign-in session has been "elevated" by entering the admin
 *    password (the ORGANIZER_PASSWORD server variable). Because sign-up does not
 *    verify email addresses, this second factor stops anyone who registers an
 *    account with the owner's email address from getting in. The elevation is
 *    stored in the database against this session id and expires after 12 hours.
 *
 * Nothing here reads roles from the browser, local storage or editable cookies.
 */

const ELEVATION_HOURS = 12;

export type AdminUser = { id: string; email: string; name: string; sessionId: string };

async function currentSession() {
  const s = await auth.api.getSession({ headers: await headers() });
  if (!s) return null;
  return { user: s.user, sessionId: s.session.id };
}

export async function isAdminEmail(email: string) {
  return (await query("select 1 from admin_users where email = $1", [email.toLowerCase()])).length > 0;
}

/** For showing the admin link: only when the email matches AND the session is elevated. Never trusted for access. */
export async function adminState(): Promise<"none" | "needs-step-up" | "admin"> {
  const s = await currentSession();
  if (!s || !(await isAdminEmail(s.user.email))) return "none";
  const ok = await query("select 1 from admin_elevations where session_id = $1 and user_id = $2 and expires_at > now()", [s.sessionId, s.user.id]);
  return ok.length ? "admin" : "needs-step-up";
}

/**
 * Guards admin pages and actions. Non-admins get a plain 404 (the admin area
 * does not reveal that it exists); the owner without a fresh step-up is sent to it.
 */
export async function requireAdmin(): Promise<AdminUser> {
  const s = await currentSession();
  if (!s) notFound();
  if (!(await isAdminEmail(s.user.email))) notFound();
  const ok = await query("select 1 from admin_elevations where session_id = $1 and user_id = $2 and expires_at > now()", [s.sessionId, s.user.id]);
  if (!ok.length) redirect("/admin/verify");
  return { id: s.user.id, email: s.user.email, name: s.user.name, sessionId: s.sessionId };
}

/** Same checks as requireAdmin, for API routes: returns null instead of redirecting. */
export async function adminOrNull(): Promise<AdminUser | null> {
  const s = await currentSession();
  if (!s || !(await isAdminEmail(s.user.email))) return null;
  const ok = await query("select 1 from admin_elevations where session_id = $1 and user_id = $2 and expires_at > now()", [s.sessionId, s.user.id]);
  return ok.length ? { id: s.user.id, email: s.user.email, name: s.user.name, sessionId: s.sessionId } : null;
}

function same(a: string, b: string) {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

/** Step-up: checks the admin password against the server variable and elevates this session only. */
export async function elevate(password: string): Promise<"ok" | "denied" | "not-configured"> {
  const s = await currentSession();
  if (!s || !(await isAdminEmail(s.user.email))) return "denied";
  const secret = process.env.ORGANIZER_PASSWORD ?? "";
  if (secret.length < 12) return "not-configured";
  if (!same(password, secret)) {
    await logActivity({ id: s.user.id, email: s.user.email }, "admin.step_up", "", "denied");
    return "denied";
  }
  await query(
    `insert into admin_elevations (session_id, user_id, expires_at) values ($1, $2, now() + ($3 || ' hours')::interval)
     on conflict (session_id) do update set expires_at = excluded.expires_at`,
    [s.sessionId, s.user.id, String(ELEVATION_HOURS)],
  );
  await query("delete from admin_elevations where expires_at < now()");
  await logActivity({ id: s.user.id, email: s.user.email }, "admin.step_up", "", "ok");
  return "ok";
}

export async function endElevation() {
  const s = await currentSession();
  if (s) await query("delete from admin_elevations where session_id = $1", [s.sessionId]);
}

/** Records an admin action: who, what, which record, result. */
export async function logActivity(actor: { id: string; email: string }, action: string, record = "", result = "ok") {
  await query("insert into activity_log (actor_user_id, actor_email, action, record, result) values ($1,$2,$3,$4,$5)", [
    actor.id,
    actor.email,
    action,
    record.slice(0, 300),
    result.slice(0, 120),
  ]).catch((e) => console.error("[activity] log failed", e));
}
