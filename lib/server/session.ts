import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { query } from "./db";

export type Profile = {
  user_id: string;
  full_name: string;
  country: string | null;
  institution: string | null;
  education_level: "high_school" | "undergraduate" | "graduate" | null;
  birth_year: number;
  telegram: string | null;
  bio: string | null;
};

/**
 * The signed-in user, derived from the session cookie only (never from client input).
 * A suspended account is treated as signed out everywhere.
 */
export const getUser = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;
  const suspended = await query("select 1 from member_settings where user_id = $1 and status = 'suspended'", [session.user.id]).catch(() => []);
  return suspended.length ? null : session.user;
});

export async function requireUser(next = "/dashboard") {
  const user = await getUser();
  if (!user) redirect(`/signin?next=${encodeURIComponent(next)}`);
  return user;
}

export async function getProfile(userId: string) {
  const rows = await query<Profile>("select user_id, full_name, country, institution, education_level, birth_year, telegram, bio from profiles where user_id = $1", [userId]);
  return rows[0] ?? null;
}

export async function isAdmin(email: string) {
  const rows = await query("select 1 from admin_users where email = $1", [email.toLowerCase()]);
  return rows.length > 0;
}
