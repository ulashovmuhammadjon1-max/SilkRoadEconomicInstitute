"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { features } from "@/lib/features";
import { profileSchema, signupExtrasSchema, isTooYoung, needsGuardian, type ProfileInput, type SignupExtras } from "@/lib/schemas";
import { notify } from "@/lib/server/member";
import { auth } from "@/lib/server/auth";
import { pool, query } from "@/lib/server/db";
import { sendEmail } from "@/lib/server/email";
import { emails } from "@/lib/server/email-templates";
import { rateLimit } from "@/lib/server/ratelimit";
import { getProfile, getUser } from "@/lib/server/session";

export type SaveResult = { ok: true; created: boolean } | { ok: false; errors: Record<string, string>; blocked?: boolean };

/** Creates or updates the signed-in user's profile. The user id always comes from the session. */
export async function saveProfile(input: ProfileInput): Promise<SaveResult> {
  if (!features.accounts) return { ok: false, errors: { form: "Accounts are not enabled." } };
  const user = await getUser();
  if (!user) return { ok: false, errors: { form: "Your session has ended. Please sign in again." } };
  if (!(await rateLimit("profile", 20, 60))) return { ok: false, errors: { form: "Too many attempts. Please wait a minute." } };

  // Under-13 check first: such users must not have any data stored.
  const year = Number(input.birthYear);
  if (Number.isInteger(year) && isTooYoung(year)) {
    await deleteUserCompletely(user.id);
    return { ok: false, blocked: true, errors: { birthYear: "You need to be at least 13 to create an account." } };
  }

  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[String(i.path[0] ?? "form")] ??= i.message;
    return { ok: false, errors };
  }
  const p = parsed.data;
  const existed = Boolean(await getProfile(user.id));
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query(
      `insert into profiles (user_id, full_name, country, institution, education_level, birth_year, telegram, bio)
       values ($1,$2,$3,$4,$5,$6,$7,$8)
       on conflict (user_id) do update set full_name=$2, country=$3, institution=$4, education_level=$5, birth_year=$6, telegram=$7, bio=$8, updated_at=now()`,
      [user.id, p.fullName, p.country, p.institution, p.educationLevel, p.birthYear, p.telegram, p.bio],
    );
    if (needsGuardian(p.birthYear)) {
      await client.query(
        `insert into guardian_consents (user_id, confirmed, guardian_email) values ($1, true, $2)
         on conflict (user_id) do update set guardian_email = $2, confirmed_at = now()`,
        [user.id, p.guardianEmail],
      );
    } else {
      await client.query("delete from guardian_consents where user_id = $1", [user.id]);
    }
    await client.query(`update "user" set name = $2, "updatedAt" = now() where id = $1`, [user.id, p.fullName]);
    await client.query("commit");
  } catch (e) {
    await client.query("rollback");
    console.error("[profile] save failed", (e as Error).message);
    return { ok: false, errors: { form: "Something went wrong while saving. Please try again." } };
  } finally {
    client.release();
  }
  return { ok: true, created: !existed };
}

/**
 * Second half of the one-step sign-up (the account was just created by the auth
 * service): stores birth year and guardian consent and creates the profile.
 */
export async function completeSignup(input: SignupExtras): Promise<SaveResult> {
  if (!features.accounts) return { ok: false, errors: { form: "Accounts are not enabled." } };
  const user = await getUser();
  if (!user) return { ok: false, errors: { form: "Your session has ended. Please sign in again." } };
  const year = Number(input.birthYear);
  if (Number.isInteger(year) && isTooYoung(year)) {
    await deleteUserCompletely(user.id);
    return { ok: false, blocked: true, errors: { birthYear: "You need to be at least 13 to create an account." } };
  }
  const parsed = signupExtrasSchema.safeParse(input);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[String(i.path[0] ?? "form")] ??= i.message;
    return { ok: false, errors };
  }
  const p = parsed.data;
  const fullName = (user.name || "").trim().slice(0, 120) || user.email.split("@")[0];
  const existed = Boolean(await getProfile(user.id));
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query(
      `insert into profiles (user_id, full_name, birth_year) values ($1,$2,$3)
       on conflict (user_id) do update set birth_year = $3, updated_at = now()`,
      [user.id, fullName.length >= 2 ? fullName : `${fullName}  `.slice(0, 2), p.birthYear],
    );
    if (needsGuardian(p.birthYear)) {
      await client.query(
        `insert into guardian_consents (user_id, confirmed, guardian_email) values ($1, true, $2)
         on conflict (user_id) do update set guardian_email = $2, confirmed_at = now()`,
        [user.id, p.guardianEmail],
      );
    }
    await client.query("insert into member_settings (user_id) values ($1) on conflict do nothing", [user.id]);
    await client.query("commit");
  } catch (e) {
    await client.query("rollback");
    console.error("[signup] profile failed", (e as Error).message);
    return { ok: false, errors: { form: "Your account was created, but we could not save your details. Please try again." } };
  } finally {
    client.release();
  }
  if (!existed) {
    await notify(user.id, {
      category: "account",
      title: "Welcome to the Silk Road Economic Institute",
      body: "Your dashboard collects the research you save, your forum submissions and competition updates.",
      link: "/dashboard",
      dedupeKey: "welcome",
    }).catch(() => {});
  }
  return { ok: true, created: !existed };
}

/** Account settings: notification preferences. */
export async function savePreferences(input: { notifyEmail: boolean; notifyEvents: boolean; notifyResearch: boolean }) {
  if (!features.accounts) return { ok: false as const };
  const user = await getUser();
  if (!user) return { ok: false as const };
  await query(
    `insert into member_settings (user_id, notify_email, notify_events, notify_research) values ($1,$2,$3,$4)
     on conflict (user_id) do update set notify_email = $2, notify_events = $3, notify_research = $4, updated_at = now()`,
    [user.id, Boolean(input.notifyEmail), Boolean(input.notifyEvents), Boolean(input.notifyResearch)],
  );
  return { ok: true as const };
}

/** Account settings: change password (requires the current one). Other sessions are signed out. */
export async function changePassword(input: { current: string; next: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!features.accounts) return { ok: false, error: "Accounts are not enabled." };
  const user = await getUser();
  if (!user) return { ok: false, error: "Your session has ended. Please sign in again." };
  if (!(await rateLimit("password-change", 5, 600))) return { ok: false, error: "Too many attempts. Please wait a few minutes." };
  if (typeof input.next !== "string" || input.next.length < 8 || input.next.length > 128) return { ok: false, error: "Use at least 8 characters for the new password." };
  try {
    await auth.api.changePassword({
      body: { currentPassword: String(input.current ?? ""), newPassword: input.next, revokeOtherSessions: true },
      headers: await headers(),
    });
    await notify(user.id, { category: "account", title: "Your password was changed", link: "/account/settings" }).catch(() => {});
    return { ok: true };
  } catch (e) {
    const msg = (e as Error).message ?? "";
    return { ok: false, error: /invalid password|INVALID_PASSWORD/i.test(msg) ? "The current password is incorrect." : "Could not change the password. Please try again." };
  }
}

async function deleteUserCompletely(userId: string) {
  try {
    await auth.api.signOut({ headers: await headers() });
  } catch {}
  // Cascades to sessions, accounts, profile, guardian consent and (later) registrations.
  await query(`delete from "user" where id = $1`, [userId]);
}

/** Permanently deletes the signed-in user's account after typing DELETE. */
export async function deleteAccount(formData: FormData) {
  if (!features.accounts) return;
  const user = await getUser();
  if (!user) redirect("/signin");
  if (String(formData.get("confirm") ?? "").trim().toUpperCase() !== "DELETE") redirect("/account/settings?delete=confirm#delete");
  const email = user.email;
  await deleteUserCompletely(user.id);
  try {
    await sendEmail({ to: email, ...emails.accountDeleted() });
  } catch {}
  redirect("/account/deleted");
}

export async function signOutAction() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/");
}
