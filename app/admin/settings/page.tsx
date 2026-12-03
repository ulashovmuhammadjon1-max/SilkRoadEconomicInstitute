import Link from "next/link";
import { AdminTitle, Badge, Flash, Section, btnPrimary } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/admin-auth";
import { query } from "@/lib/server/db";
import { saveSettings } from "../actions";

export const metadata = { title: "Platform settings" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const [s] = await query<{ signups_open: boolean }>("select signups_open from platform_settings where id = 1");
  // Only whether each server setting exists is shown, never its value.
  const configured = [
    { name: "Database", ok: Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL) },
    { name: "Sign-in secret (BETTER_AUTH_SECRET)", ok: Boolean(process.env.BETTER_AUTH_SECRET) },
    { name: "Organizer password for the competition panel (ORGANIZER_PASSWORD)", ok: Boolean(process.env.ORGANIZER_PASSWORD) },
    { name: "Email service (RESEND_API_KEY)", ok: Boolean(process.env.RESEND_API_KEY) },
  ];
  return (
    <>
      <AdminTitle eyebrow="Platform" title="Platform settings" />
      <Flash msg={sp.msg} error={sp.error} />

      <Section title="Accounts">
        <form action={saveSettings} className="space-y-4 border border-cream-300 bg-white p-4">
          <label className="flex items-start gap-3 text-navy">
            <input type="checkbox" name="signups_open" defaultChecked={s?.signups_open ?? true} className="mt-1 h-4 w-4" />
            <span>
              <span className="font-medium">Allow new sign-ups</span>
              <span className="block text-sm text-ink-muted">When off, existing members can still sign in, but nobody can create a new account.</span>
            </span>
          </label>
          <button type="submit" className={btnPrimary}>Save</button>
        </form>
      </Section>

      <Section title="Server configuration">
        <ul className="divide-y divide-cream-300 border border-cream-300 bg-white">
          {configured.map((c) => (
            <li key={c.name} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
              <span>{c.name}</span>
              <Badge tone={c.ok ? "good" : "warn"}>{c.ok ? "Configured" : "Not set"}</Badge>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-ink-muted">
          These values are kept in Vercel (Project → Settings → Environment Variables) and are never shown here.
        </p>
      </Section>

      <Section title="Administrator access">
        <div className="space-y-2 border border-cream-300 bg-white p-4 text-sm text-ink-soft">
          <p>
            You are signed in as <strong className="text-navy">{admin.email}</strong>. Administrator access is given to existing accounts on the{" "}
            <Link href="/admin/admins" className="link">
              Administrators
            </Link>{" "}
            page, and each sign-in must be confirmed with the administrator&rsquo;s own password. It can never be gained by signing up.
          </p>
          <p>
            Team profiles, judges and contact links are edited in the{" "}
            <Link href="/cms" className="link">
              content editor
            </Link>{" "}
            (GitHub sign-in).
          </p>
        </div>
      </Section>
    </>
  );
}
