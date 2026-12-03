import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { VerifyForm } from "@/components/admin/VerifyForm";
import { adminState } from "@/lib/server/admin-auth";

export const metadata = { title: "Confirm it's you" };

/** Step-up for administrator accounts: required once per sign-in session (expires after 12 hours). */
export default async function VerifyPage() {
  const state = await adminState();
  if (state === "none") notFound();
  if (state === "admin") redirect("/admin");
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-16">
      <p className="label">Silk Road Economic Institute</p>
      <h1 className="mt-2 font-serif text-4xl text-navy">Confirm it&rsquo;s you</h1>
      <p className="mt-4 text-ink-soft">
        For security, confirm your account password before the admin dashboard opens. It stays unlocked on this device for up to 12 hours.
      </p>
      <VerifyForm />
      <p className="mt-8 text-sm">
        <Link href="/" className="link">
          Back to the website
        </Link>
      </p>
    </div>
  );
}
