import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChangePassword } from "@/components/account/ChangePassword";
import { DeleteAccount } from "@/components/account/DeleteAccount";
import { PreferencesForm } from "@/components/account/PreferencesForm";
import { ProfileForm } from "@/components/account/ProfileForm";
import type { COUNTRY_CODES } from "@/lib/countries";
import { features } from "@/lib/features";
import { query } from "@/lib/server/db";
import { getSettings } from "@/lib/server/member";
import { getProfile, requireUser } from "@/lib/server/session";
import { signOutAction } from "@/app/(site)/account/actions";

export const metadata: Metadata = { title: "Account settings", robots: { index: false } };

const SECTIONS = [
  { id: "personal", label: "Personal information" },
  { id: "account", label: "Account" },
  { id: "preferences", label: "Notifications" },
  { id: "security", label: "Security" },
];

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ delete?: string; password?: string }> }) {
  if (!features.accounts) notFound();
  const user = await requireUser("/account/settings");
  const profile = await getProfile(user.id);
  if (!profile) redirect("/account/setup?next=/account/settings");
  const sp = await searchParams;
  const [settings, guardian, hasPassword] = await Promise.all([
    getSettings(user.id),
    query<{ guardian_email: string | null }>("select guardian_email from guardian_consents where user_id = $1", [user.id]).then((r) => r[0]),
    query(`select 1 from account where "userId" = $1 and "providerId" = 'credential'`, [user.id]).then((r) => r.length > 0),
  ]);
  const created = new Date(user.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <section className="page py-14 md:py-20">
      <p className="label">
        <Link href="/dashboard" className="hover:text-midnight">
          Dashboard
        </Link>{" "}
        / Settings
      </p>
      <h1 className="mt-3 font-serif text-h1 text-midnight">Account settings</h1>
      <div className="mt-10 grid gap-10 lg:grid-cols-12">
        <nav aria-label="Settings sections" className="lg:col-span-3">
          <ul className="flex flex-wrap gap-x-5 gap-y-2 border-b border-cream-300 pb-4 text-ui lg:sticky lg:top-28 lg:block lg:space-y-3 lg:border-b-0 lg:border-l lg:pb-0 lg:pl-5">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="text-ink-soft hover:text-midnight">
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="space-y-14 lg:col-span-8">
          <section id="personal" aria-labelledby="personal-h" className="scroll-mt-28">
            <h2 id="personal-h" className="font-serif text-h2 text-midnight">
              Personal information
            </h2>
            <p className="mt-2 text-sm text-ink-muted">Private: never shown on the public site.</p>
            <div className="mt-6 border-t border-cream-300 pt-6">
              <ProfileForm
                mode="edit"
                email={user.email}
                initial={{
                  fullName: profile.full_name,
                  country: (profile.country ?? "") as (typeof COUNTRY_CODES)[number],
                  institution: profile.institution ?? "",
                  educationLevel: profile.education_level ?? undefined,
                  birthYear: profile.birth_year,
                  telegram: profile.telegram ?? "",
                  bio: profile.bio ?? "",
                  guardianConfirmed: Boolean(guardian),
                  guardianEmail: guardian?.guardian_email ?? "",
                }}
              />
            </div>
          </section>

          <section id="account" aria-labelledby="account-h" className="scroll-mt-28">
            <h2 id="account-h" className="font-serif text-h2 text-midnight">
              Account
            </h2>
            <dl className="mt-6 grid gap-6 border-t border-cream-300 pt-6 sm:grid-cols-3">
              <div>
                <dt className="label">Email</dt>
                <dd className="mt-1 break-all text-ink">{user.email}</dd>
              </div>
              <div>
                <dt className="label">Member since</dt>
                <dd className="mt-1 text-ink">{created}</dd>
              </div>
              <div>
                <dt className="label">Status</dt>
                <dd className="mt-1 text-ink">{settings.status === "active" ? "Active" : "Suspended"}{settings.role === "judge" ? " · Judge" : ""}</dd>
              </div>
            </dl>
          </section>

          <section id="preferences" aria-labelledby="pref-h" className="scroll-mt-28">
            <h2 id="pref-h" className="font-serif text-h2 text-midnight">
              Notifications
            </h2>
            <div className="mt-6 border-t border-cream-300 pt-6">
              <PreferencesForm initial={{ notifyEmail: settings.notify_email, notifyEvents: settings.notify_events, notifyResearch: settings.notify_research }} />
            </div>
          </section>

          <section id="security" aria-labelledby="sec-h" className="scroll-mt-28">
            <h2 id="sec-h" className="font-serif text-h2 text-midnight">
              Security
            </h2>
            <div className="mt-6 space-y-10 border-t border-cream-300 pt-6">
              {hasPassword ? <ChangePassword changed={sp.password === "changed"} /> : <p className="text-ink-soft">You sign in with a link or Google, so there is no password to change.</p>}
              <form action={signOutAction}>
                <button type="submit" className="btn btn-ghost min-h-11">
                  Sign out
                </button>
              </form>
              <div id="delete" className="scroll-mt-28 border-t border-cream-300 pt-6">
                <DeleteAccount askedConfirm={sp.delete === "confirm"} />
              </div>
            </div>
          </section>
        </div>
      </div>
    </section>
  );
}
