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
 * 1. The signed-in account is in the `admin_users` table, matched by account id
 *    (an email address alone is never enough, because sign-up does not verify
 *    emails). Only the owner's seeded row also matches by email. Rows are added
 *    and removed only by an elevated administrator (/admin/admins), never by
 *    sign-up or any member-facing page.
 * 2. The current sign-in session has been "elevated" by re-entering the admin's
 *    own account password (or the ORGANIZER_PASSWORD server variable). The
 *    elevation is stored against this session id and expires after 12 hours.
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

/** Is this account an administrator? Matched by account id; the owner's seeded row also by email. */
export async function isAdminAccount(user: { id: string; email: string }) {
  const rows = await query(
    "select 1 from admin_users where user_id = $1 or (user_id is null and is_owner and email = $2)",
    [user.id, user.email.toLowerCase()],
  );
  return rows.length > 0;
}

/** For showing the admin link: only when the email matches AND the session is elevated. Never trusted for access. */
export async function adminState(): Promise<"none" | "needs-step-up" | "admin"> {
  const s = await currentSession();
  if (!s || !(await isAdminAccount(s.user))) return "none";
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
  if (!(await isAdminAccount(s.user))) notFound();
  const ok = await query("select 1 from admin_elevations where session_id = $1 and user_id = $2 and expires_at > now()", [s.sessionId, s.user.id]);
  if (!ok.length) redirect("/admin/verify");
  return { id: s.user.id, email: s.user.email, name: s.user.name, sessionId: s.sessionId };
}

/** Same checks as requireAdmin, for API routes: returns null instead of redirecting. */
export async function adminOrNull(): Promise<AdminUser | null> {
  const s = await currentSession();
  if (!s || !(await isAdminAccount(s.user))) return null;
  const ok = await query("select 1 from admin_elevations where session_id = $1 and user_id = $2 and expires_at > now()", [s.sessionId, s.user.id]);
  return ok.length ? { id: s.user.id, email: s.user.email, name: s.user.name, sessionId: s.sessionId } : null;
}

function same(a: string, b: string) {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

async function ownPasswordOk(password: string) {
  try {
    await auth.api.verifyPassword({ body: { password }, headers: await headers() });
    return true;
  } catch {
    return false;
  }
}

/** Step-up: the admin re-enters their own account password (or the server's ORGANIZER_PASSWORD); elevates this session only. */
export async function elevate(password: string): Promise<"ok" | "denied"> {
  const s = await currentSession();
  if (!s || !(await isAdminAccount(s.user))) return "denied";
  const secret = process.env.ORGANIZER_PASSWORD ?? "";
  const ok = (secret.length >= 12 && same(password, secret)) || (await ownPasswordOk(password));
  if (!ok) {
    await logActivity({ id: s.user.id, email: s.user.email }, "admin.step_up", "", "denied");
    return "denied";
  }
  await query(
    `insert into admin_elevations (session_id, user_id, expires_at) values ($1, $2, now() + ($3 || ' hours')::interval)
     on conflict (session_id) do update set expires_at = excluded.expires_at`,
    [s.sessionId, s.user.id, String(ELEVATION_HOURS)],
  );
  await query("delete from admin_elevations where expires_at < now()");
  // Bind the owner's seeded row to this account on first use.
  await query("update admin_users set user_id = $1 where user_id is null and is_owner and email = $2", [s.user.id, s.user.email.toLowerCase()]).catch(() => {});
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
