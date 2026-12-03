import { AdminTitle, Badge, Flash, Section, TableWrap, btnAccent, fieldLabel, fmtDate, input } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/admin-auth";
import { query } from "@/lib/server/db";
import { addAdmin, removeAdmin } from "../actions";

export const metadata = { title: "Administrators" };

type Row = { email: string; is_owner: boolean; added_by: string; created_at: Date; name: string | null; user_id: string | null };

export default async function AdminsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const rows = await query<Row>(
    `select a.email, a.is_owner, a.added_by, a.created_at, u.name, a.user_id
       from admin_users a left join "user" u on u.id = a.user_id
      order by a.is_owner desc, a.created_at`,
  );

  return (
    <>
      <AdminTitle eyebrow="People" title="Administrators" />
      <p className="-mt-4 mb-8 max-w-3xl text-ink-soft">
        Administrators can publish content, manage members, the Research Forum and the Case Competition, and add or remove other administrators. Each one
        confirms their own password before the dashboard opens. Every change is recorded in the activity log.
      </p>
      <Flash msg={sp.msg} error={sp.error} />

      <Section title="Add an administrator">
        <form action={addAdmin} className="flex max-w-xl flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="admin-email" className={fieldLabel}>
              Email of an existing SREI account
            </label>
            <input id="admin-email" name="email" type="email" required autoComplete="off" placeholder="name@example.com" className={input} />
          </div>
          <button type="submit" className={btnAccent}>
            Make administrator
          </button>
        </form>
        <p className="mt-2 text-sm text-ink-muted">The person must already have an account. They get a notification and see “Admin dashboard” in their account menu.</p>
      </Section>

      <Section title={`Current administrators (${rows.length})`}>
        <TableWrap label="Administrators">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Added</th>
              <th>Added by</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.email} data-admin={r.email}>
                <td className="font-medium text-navy">
                  {r.name ?? "—"} {r.is_owner && <Badge tone="info">owner</Badge>} {r.user_id === me.id && <Badge>you</Badge>}
                </td>
                <td className="break-all">{r.email}</td>
                <td className="whitespace-nowrap">{fmtDate(r.created_at)}</td>
                <td className="break-all">{r.added_by || "—"}</td>
                <td>
                  {r.is_owner ? (
                    <span className="text-xs text-ink-muted">Cannot be removed</span>
                  ) : r.user_id === me.id ? (
                    <span className="text-xs text-ink-muted">—</span>
                  ) : (
                    <form action={removeAdmin}>
                      <input type="hidden" name="email" value={r.email} />
                      <button type="submit" className="text-xs text-rust underline">
                        Remove access
                      </button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      </Section>
    </>
  );
}
