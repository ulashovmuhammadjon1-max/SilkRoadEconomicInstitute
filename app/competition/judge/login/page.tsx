import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/comp/LoginForm";
import { compEnabled, getSession } from "@/lib/server/comp/core";
import { loginJudge } from "../actions";

export const metadata: Metadata = { title: "Judge sign in", robots: { index: false } };

export default async function JudgeLogin() {
  const s = compEnabled() ? await getSession() : null;
  if (s && (s.kind === "judge" || s.kind === "organizer")) redirect("/competition/judge");
  return (
    <section className="page flex justify-center py-16 md:py-24">
      <div className="pop-card w-full max-w-md p-8">
        <p className="pop-label !text-pop-teal-ink">Judging panel</p>
        <h1 className="mt-2 text-4xl font-black tracking-tight">Judge sign in</h1>
        {compEnabled() ? (
          <>
            <LoginForm action={loginJudge} fields={[{ name: "username", label: "Username", autoComplete: "username" }, { name: "password", label: "Password", type: "password", autoComplete: "current-password" }]} submit="Sign in" />
            <p className="mt-6 text-sm text-pop-muted">
              Your account is created by the organizer. Organizer? <Link href="/competition/organizer/login" className="font-semibold underline underline-offset-4">Sign in here</Link>.
            </p>
          </>
        ) : (
          <p className="mt-4 text-pop-muted">Judging opens when the competition platform is live.</p>
        )}
      </div>
    </section>
  );
}
