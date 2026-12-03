import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/comp/LoginForm";
import { compEnabled, getSession, organizerConfigured } from "@/lib/server/comp/core";
import { loginOrganizer } from "../actions";

export const metadata: Metadata = { title: "Organizer sign in", robots: { index: false } };

export default async function OrganizerLogin() {
  if (compEnabled() && (await getSession())?.kind === "organizer") redirect("/competition/organizer");
  return (
    <section className="page flex justify-center py-16 md:py-24">
      <div className="pop-card w-full max-w-md p-8">
        <p className="pop-label !text-pop-orange-ink">Organizer</p>
        <h1 className="mt-2 text-4xl font-black tracking-tight">Control panel</h1>
        {!compEnabled() || !organizerConfigured() ? (
          <p className="mt-4 text-pop-muted">The organizer panel becomes available once the competition database and organizer password are set up on the server.</p>
        ) : (
          <LoginForm action={loginOrganizer} fields={[{ name: "password", label: "Organizer password", type: "password", autoComplete: "current-password" }]} submit="Sign in" />
        )}
      </div>
    </section>
  );
}
