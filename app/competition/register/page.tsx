import { requireSiteAccount } from "@/lib/server/comp/gate";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/comp/RegisterForm";
import { query } from "@/lib/server/db";
import { compEnabled, getSession, getSettings } from "@/lib/server/comp/core";
import { getMyTeamForUser } from "@/lib/server/comp/membership";

export const metadata: Metadata = { title: "Register your team" };

export default async function RegisterPage() {
  const { user, profile } = await requireSiteAccount("/competition/register");
  if (compEnabled() && (await getMyTeamForUser(user.id))) redirect("/competition/team");
  if (!compEnabled()) {
    return (
      <section className="page py-24">
        <h1 className="text-4xl font-black">Registration opens soon</h1>
        <p className="mt-4 text-pop-muted">The competition platform is being set up. Check back shortly.</p>
      </section>
    );
  }
  const s = await getSession();
  if (s?.kind === "member") redirect("/competition/team");
  const settings = await getSettings();
  const taken = Number((await query<{ c: string }>("select count(*) c from comp_teams where status='registered'"))[0].c);
  const spots = Math.max(0, settings.max_teams - taken);
  const closed = !settings.registration_open;
  const full = spots === 0;
  return (
    <section className="page grid-12 gap-y-10 py-12 md:py-20">
      <div className="col-span-12 lg:col-span-4">
        <p className="pop-label !text-pop-orange-ink">Join the competition</p>
        <h1 className="mt-3 text-5xl font-black leading-[0.95] tracking-tight md:text-6xl">
          Register your <span className="font-serif font-normal italic">team</span>
        </h1>
        <p className="mt-5 text-lg text-pop-muted">One person registers all three members. You&rsquo;ll land in your private team dashboard right away, with a link to share with your teammates.</p>
        <ul className="mt-8 space-y-3 font-semibold">
          {["No email confirmation", settings.require_approval ? "The organizers approve each team" : "No waiting for approval", "Takes under a minute"].map((t) => (
            <li key={t} className="flex items-center gap-3">
              <span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-full bg-pop-teal text-sm text-pop-ink">✓</span>
              {t}
            </li>
          ))}
        </ul>
        <p className="mt-8 text-sm text-pop-muted">
          Already registered? Ask your team leader for your team&rsquo;s invite link, or{" "}
          <Link href="/competition/team" className="font-semibold underline underline-offset-4">open your dashboard</Link>.
        </p>
      </div>
      <div className="pop-card col-span-12 p-6 md:p-10 lg:col-span-7 lg:col-start-6">
        {closed ? (
          <div role="status">
            <p className="text-2xl font-black">Registration is closed.</p>
            <p className="mt-2 text-pop-muted">Follow the announcements for any changes.</p>
          </div>
        ) : (
          <>
            {full && (
              <p role="status" className="mb-6 rounded-2xl bg-pop-yellow p-4 font-semibold text-pop-ink">
                All {settings.max_teams} team places are taken. You can still register: your team joins the waiting list and moves up if a place becomes free.
              </p>
            )}
            <RegisterForm spots={spots} defaults={{ member1: profile.full_name, email: user.email }} />
          </>
        )}
      </div>
    </section>
  );
}
