import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { features } from "@/lib/features";
import { listNotifications } from "@/lib/server/member";
import { requireUser } from "@/lib/server/session";
import { markAllRead, markOneRead } from "./actions";

export const metadata: Metadata = { title: "Notifications", robots: { index: false } };
export const dynamic = "force-dynamic";

const CATEGORY = { account: "Account", events: "Events", research: "Research" } as const;

export default async function NotificationsPage() {
  if (!features.accounts) notFound();
  const user = await requireUser("/notifications");
  const items = await listNotifications(user.id, 100);
  const unread = items.filter((n) => !n.read_at).length;
  return (
    <section className="page py-14 md:py-20">
      <p className="label">
        <Link href="/dashboard" className="hover:text-midnight">
          Dashboard
        </Link>{" "}
        / Notifications
      </p>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-serif text-h1 text-midnight">Notifications</h1>
        {unread > 0 && (
          <form action={markAllRead}>
            <button type="submit" className="btn btn-ghost min-h-11">
              Mark all as read
            </button>
          </form>
        )}
      </div>
      <p className="mt-3 text-ink-soft">
        {unread > 0 ? `${unread} unread.` : "You're all caught up."} Choose which updates you get in{" "}
        <Link href="/account/settings#preferences" className="link">
          settings
        </Link>
        .
      </p>
      {items.length === 0 ? (
        <div className="mt-10 bg-cream-50 p-8">
          <p className="font-serif text-h3 text-midnight">No notifications yet</p>
          <p className="mt-2 max-w-xl text-ink-soft">Announcements, deadline reminders, competition updates and reviews of your submissions will appear here.</p>
        </div>
      ) : (
        <ul className="mt-10 divide-y divide-cream-300 border-y border-cream-300">
          {items.map((n) => (
            <li key={n.id} className={`flex flex-wrap items-start gap-4 py-5 ${n.read_at ? "" : "bg-cream-50"}`}>
              <span aria-hidden="true" className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${n.read_at ? "bg-transparent" : "bg-coral"}`} />
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[0.7rem] uppercase tracking-[0.1em] text-ink-muted">
                  {CATEGORY[n.category]} · {new Date(n.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC
                  {!n.read_at && <span className="sr-only"> · unread</span>}
                </p>
                <p className="mt-1 font-medium text-midnight">{n.title}</p>
                {n.body && <p className="mt-1 text-ink-soft">{n.body}</p>}
              </div>
              <div className="flex items-center gap-4">
                {n.link && (
                  <Link href={n.link} className="link text-sm">
                    Open
                  </Link>
                )}
                {!n.read_at && (
                  <form action={markOneRead}>
                    <input type="hidden" name="id" value={n.id} />
                    <button type="submit" className="text-sm text-ink-soft underline underline-offset-4 hover:text-midnight">
                      Mark read
                    </button>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
