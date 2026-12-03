import Link from "next/link";
import { AdminTitle, Badge, Empty, Section, Stat, TableWrap, fmtDate } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/admin-auth";
import { query } from "@/lib/server/db";

export const metadata = { title: "Overview" };

type Counts = {
  users: number;
  users_week: number;
  articles: number;
  papers: number;
  briefs: number;
  drafts: number;
  scheduled: number;
  submissions: number;
  editions: number;
  teams: number;
  teams_pending: number;
  subs_waiting: number;
};

export default async function AdminOverview() {
  const admin = await requireAdmin();
  const [c] = await query<Counts>(`select
    (select count(*) from "user")::int as users,
    (select count(*) from "user" where "createdAt" > now() - interval '7 days')::int as users_week,
    (select count(*) from posts where kind = 'article' and status = 'published' and published_at <= now())::int as articles,
    (select count(*) from posts where kind = 'paper' and status = 'published' and published_at <= now())::int as papers,
    (select count(*) from posts where kind = 'brief' and status = 'published' and published_at <= now())::int as briefs,
    (select count(*) from posts where status = 'draft')::int as drafts,
    (select count(*) from posts where status = 'published' and published_at > now())::int as scheduled,
    (select count(*) from forum_submissions where status <> 'draft')::int as submissions,
    (select count(*) from forum_editions where status in ('upcoming','open'))::int as editions,
    (select count(*) from comp_teams where status <> 'removed')::int as teams,
    (select count(*) from comp_teams where status = 'pending')::int as teams_pending,
    (select count(*) from forum_submissions where status = 'submitted')::int as subs_waiting`);
  const activity = await query<{ id: number; actor_email: string; action: string; record: string; result: string; created_at: Date }>(
    "select id, actor_email, action, record, result, created_at from activity_log order by created_at desc, id desc limit 10",
  );
  const signups = await query<{ name: string; email: string; createdAt: Date }>(
    `select name, email, "createdAt" from "user" order by "createdAt" desc limit 6`,
  );
  const pending = c.teams_pending + c.subs_waiting;

  return (
    <>
      <AdminTitle eyebrow={`Signed in as ${admin.email}`} title="Overview" />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Members" value={c.users} href="/admin/users" note={`${c.users_week} new this week`} />
        <Stat label="Published articles" value={c.articles} href="/admin/content?kind=article" />
        <Stat label="Drafts" value={c.drafts} href="/admin/content?kind=article&status=draft" note={c.scheduled ? `${c.scheduled} scheduled` : undefined} />
        <Stat label="Working papers · briefs" value={`${c.papers} · ${c.briefs}`} href="/admin/content?kind=paper" />
        <Stat label="Research submissions" value={c.submissions} href="/admin/forum" />
        <Stat label="Active forum editions" value={c.editions} href="/admin/forum" />
        <Stat label="Competition teams" value={c.teams} href="/admin/competition" />
        <Stat label="Pending actions" value={pending} note={pending ? `${c.teams_pending} team approvals · ${c.subs_waiting} papers to review` : "Nothing waiting"} />
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[2fr_1fr]">
        <Section title="Recent activity" action={<Link href="/admin/activity" className="link text-sm">Full log</Link>}>
          {activity.length ? (
            <TableWrap label="Recent admin activity">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Action</th>
                  <th>Record</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                {activity.map((a) => (
                  <tr key={a.id}>
                    <td className="whitespace-nowrap">{fmtDate(a.created_at, true)}</td>
                    <td className="font-mono text-xs">{a.action}</td>
                    <td>{a.record || "—"}</td>
                    <td>
                      <Badge tone={a.result === "ok" ? "good" : "warn"}>{a.result}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          ) : (
            <Empty>No admin actions yet.</Empty>
          )}
        </Section>

        <Section title="Newest members">
          {signups.length ? (
            <ul className="divide-y divide-cream-300 border border-cream-300 bg-white">
              {signups.map((u) => (
                <li key={u.email} className="px-4 py-3">
                  <p className="font-medium text-navy">{u.name}</p>
                  <p className="text-xs text-ink-muted">
                    {u.email} · {fmtDate(u.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No members yet.</Empty>
          )}
        </Section>
      </div>

      <Section title="Quick actions">
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/content/new?kind=article" className="btn btn-primary">New article</Link>
          <Link href="/admin/content/new?kind=brief" className="btn btn-ghost">New weekly brief</Link>
          <Link href="/admin/content/new?kind=paper" className="btn btn-ghost">New working paper</Link>
          <Link href="/admin/announcements" className="btn btn-ghost">Post an announcement</Link>
        </div>
      </Section>
    </>
  );
}
