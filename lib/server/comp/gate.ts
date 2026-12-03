import "server-only";
import { notFound, redirect } from "next/navigation";
import { features } from "@/lib/features";
import { getProfile, getUser } from "@/lib/server/session";

/**
 * The participant side of the competition is only for people with an SREI
 * account. Signed-out visitors are sent to sign up and come straight back.
 * (Organizer and judge pages have their own logins and don't use this.)
 */
export async function requireSiteAccount(next: string) {
  if (!features.accounts) notFound();
  const user = await getUser();
  if (!user) redirect(`/signup?next=${encodeURIComponent(next)}`);
  const profile = await getProfile(user.id);
  if (!profile) redirect(`/account/setup?next=${encodeURIComponent(next)}`);
  return { user, profile };
}
