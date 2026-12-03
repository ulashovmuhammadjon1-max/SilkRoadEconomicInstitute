import Link from "next/link";
import { AdminTitle, Badge, Empty, TableWrap, fmtDate } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/admin-auth";
import { query } from "@/lib/server/db";

export const metadata = { title: "Activity log" };

const PER_PAGE = 50;
type Row = { id: number; actor_email: string; action: string; record: string; result: string; created_at: Date };

export default async function ActivityPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const [{ n }] = await query<{ n: number }>("select count(*)::int as n from activity_log");
  const rows = await query<Row>(
    `select id, actor_email, action, record, result, created_at from activity_log order by created_at desc, id desc limit ${PER_PAGE} offset ${(page - 1) * PER_PAGE}`,
  );
  const pages = Math.max(1, Math.ceil(n / PER_PAGE));
  return (
    <>
      <AdminTitle eyebrow="Audit" title="Activity log" />
      <p className="mb-6 text-sm text-ink-muted">Every change made in the admin dashboard, including refused attempts. {n} entries.</p>
      {rows.length ? (
        <TableWrap label="Activity log">
          <thead>
            <tr>
              <th>Time (UTC)</th>
              <th>Admin</th>
              <th>Action</th>
              <th>Record</th>
              <th>Result</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id}>
                <td className="whitespace-nowrap">{fmtDate(a.created_at, true)}</td>
                <td className="break-all">{a.actor_email || "—"}</td>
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
        <Empty>No admin actions recorded yet.</Empty>
      )}
      {pages > 1 ? (
        <nav aria-label="Pages" className="mt-6 flex items-center gap-4 text-sm">
          {page > 1 ? <Link href={`/admin/activity?page=${page - 1}`} className="link">← Newer</Link> : null}
          <span className="text-ink-muted">Page {page} of {pages}</span>
          {page < pages ? <Link href={`/admin/activity?page=${page + 1}`} className="link">Older →</Link> : null}
        </nav>
      ) : null}
    </>
  );
}
