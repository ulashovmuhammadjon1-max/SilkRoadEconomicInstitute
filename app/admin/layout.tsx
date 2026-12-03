import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminSidebar } from "@/components/admin/Sidebar";
import { adminState } from "@/lib/server/admin-auth";
import { features } from "@/lib/features";
import { endAdminSession } from "./actions";
import "./admin.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | SREI Admin" },
  robots: { index: false, follow: false, nocache: true },
};

/**
 * The admin area. Visitors and members who are not the owner get a 404: the
 * layout checks on the server before anything is rendered, and every page and
 * action checks again with requireAdmin().
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!features.accounts) notFound();
  const state = await adminState();
  if (state === "none") notFound();

  if (state === "needs-step-up") {
    return <div className="min-h-screen bg-cream text-ink">{children}</div>;
  }

  return (
    <div className="min-h-screen bg-cream text-ink md:flex">
      <a href="#admin-main" className="skip-link">
        Skip to content
      </a>
      <Suspense fallback={<aside className="bg-midnight md:w-64" />}>
        <AdminSidebar endSession={endAdminSession} />
      </Suspense>
      <main id="admin-main" className="min-w-0 flex-1 px-4 py-8 md:px-10 md:py-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
