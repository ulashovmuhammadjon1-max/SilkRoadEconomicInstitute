import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PasswordForm } from "@/components/account/PasswordForm";
import { features, turnstileSiteKey } from "@/lib/features";
import { getUser } from "@/lib/server/session";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

const safeNext = (n?: string) => (n && n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard");

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (!features.accounts) notFound();
  const next = safeNext((await searchParams).next);
  if (await getUser()) redirect(next);
  const forCompetition = next.startsWith("/competition");
  return (
    <section className="page grid-12 gap-y-10 py-16 md:py-24">
      <div className="col-span-12 lg:col-span-5 lg:col-start-2">
        <p className="label">Membership</p>
        <h1 className="mt-4 font-serif text-h1 text-midnight">{forCompetition ? "Create your account to join the Case Competition" : "Create an account"}</h1>
        <p className="mt-5 text-lead text-ink-soft">
          {forCompetition
            ? "The Economics Case Competition is open to SREI members. Create your account (no email confirmation needed), then register your team."
            : "For students who want to take part in SREI research forums and the Economics Case Competition. It takes a minute; no email confirmation needed."}
        </p>
        <ul className="mt-8 space-y-3 text-sm text-ink-soft">
          <li className="flex gap-3"><span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-turquoise" />Save articles and working papers to your own library.</li>
          <li className="flex gap-3"><span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-turquoise" />Submit research to the Research Forum and register for the Case Competition.</li>
          <li className="flex gap-3"><span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-turquoise" />Get notified about deadlines, results and announcements.</li>
        </ul>
        <p className="mt-6 text-sm text-ink-muted">Accounts are for students aged 13 and over. Under 18? You&rsquo;ll be asked to confirm a parent or guardian agrees.</p>
      </div>
      <div className="col-span-12 rounded-[28px] border border-cream-300 bg-paper p-6 md:p-8 lg:col-span-4 lg:col-start-8">
        <PasswordForm mode="signup" next={next} turnstileSiteKey={features.turnstile ? turnstileSiteKey : ""} />
        <p className="mt-6 text-xs text-ink-muted">
          By creating an account you agree to the{" "}
          <Link href="/terms" className="link">
            terms of participation
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="link">
            privacy notice
          </Link>
          .
        </p>
      </div>
    </section>
  );
}
