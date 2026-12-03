import { AdminTitle, Badge, Empty, Flash, Section, btnGhost, btnPrimary, fieldLabel, fmtDate, input } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/admin-auth";
import { query } from "@/lib/server/db";
import { createAnnouncement, toggleAnnouncement } from "../actions";

export const metadata = { title: "Announcements" };

const PLACEMENTS = { dashboard: "Member dashboards", forum: "Research Forum page", competition: "Case Competition page", all: "Everywhere" } as const;
type Row = { id: number; title: string; body: string; link: string; placement: keyof typeof PLACEMENTS; active: boolean; created_at: Date };

export default async function AnnouncementsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const rows = await query<Row>("select id, title, body, link, placement, active, created_at from site_announcements order by created_at desc limit 100");
  return (
    <>
      <AdminTitle eyebrow="Communication" title="Announcements" />
      <Flash msg={sp.msg} error={sp.error} />

      <Section title="New announcement">
        <form action={createAnnouncement} className="space-y-4 border border-cream-300 bg-white p-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="a-title" className={fieldLabel}>Title</label>
              <input id="a-title" name="title" required minLength={2} maxLength={160} className={input} />
            </div>
            <div>
              <label htmlFor="a-placement" className={fieldLabel}>Where to show it</label>
              <select id="a-placement" name="placement" defaultValue="dashboard" className={input}>
                {Object.entries(PLACEMENTS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="a-body" className={fieldLabel}>Message</label>
            <textarea id="a-body" name="body" rows={3} maxLength={2000} className={input} />
          </div>
          <div>
            <label htmlFor="a-link" className={fieldLabel}>Link (optional)</label>
            <input id="a-link" name="link" placeholder="/forum or https://…" maxLength={300} className={input} />
          </div>
          <label className="flex items-center gap-2 text-sm text-navy">
            <input type="checkbox" name="notify" className="h-4 w-4" />
            Also send it to every member&rsquo;s notifications (members who turned off event notifications are skipped)
          </label>
          <button type="submit" className={btnPrimary}>Publish announcement</button>
        </form>
      </Section>

      <Section title="Published">
        {rows.length ? (
          <ul className="space-y-3">
            {rows.map((a) => (
              <li key={a.id} className="flex flex-col gap-3 border border-cream-300 bg-white p-4 md:flex-row md:items-start md:justify-between">
                <div>
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-navy">{a.title}</span>
                    <Badge tone={a.active ? "good" : "neutral"}>{a.active ? "Showing" : "Hidden"}</Badge>
                    <Badge tone="info">{PLACEMENTS[a.placement]}</Badge>
                  </p>
                  {a.body ? <p className="mt-1 text-sm text-ink-soft">{a.body}</p> : null}
                  <p className="mt-1 text-xs text-ink-muted">
                    {fmtDate(a.created_at, true)}
                    {a.link ? ` · ${a.link}` : ""}
                  </p>
                </div>
                <form action={toggleAnnouncement}>
                  <input type="hidden" name="id" value={a.id} />
                  <button type="submit" className={btnGhost}>{a.active ? "Hide" : "Show again"}</button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No announcements yet.</Empty>
        )}
      </Section>
    </>
  );
}
