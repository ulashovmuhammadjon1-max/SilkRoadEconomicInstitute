import Link from "next/link";
import { AdminTitle, Badge, Empty, Flash, TableWrap, btnGhost, fmtDate, input } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/admin-auth";
import { query } from "@/lib/server/db";
import { addAdmin, updateUser } from "../actions";

export const metadata = { title: "Users" };

const PER_PAGE = 25;
type Row = {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
  country: string | null;
  institution: string | null;
  role: string | null;
  status: string | null;
  is_admin: boolean;
};

export default async function UsersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const page = Math.max(1, Number(sp.page) || 1);
  const like = `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
  const where = q ? `where u.name ilike $1 or u.email ilike $1` : "";
  const params = q ? [like] : [];
  const [{ n }] = await query<{ n: number }>(`select count(*)::int as n from "user" u ${where}`, params);
  const rows = await query<Row>(
    `select u.id, u.name, u.email, u."createdAt", p.country, p.institution, s.role, s.status,
       exists (select 1 from admin_users a where a.user_id = u.id or (a.user_id is null and a.is_owner and a.email = lower(u.email))) as is_admin
     from "user" u
     left join profiles p on p.user_id = u.id
     left join member_settings s on s.user_id = u.id
     ${where}
     order by u."createdAt" desc
     limit ${PER_PAGE} offset ${(page - 1) * PER_PAGE}`,
    params,
  );
  const pages = Math.max(1, Math.ceil(n / PER_PAGE));
  const here = `/admin/users?${new URLSearchParams({ ...(q ? { q } : {}), ...(page > 1 ? { page: String(page) } : {}) }).toString()}`;
  const pageHref = (p: number) => `/admin/users?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) }).toString()}`;

  return (
    <>
      <AdminTitle eyebrow="People" title="Users" />
      <Flash msg={sp.msg} error={sp.error} />

      <form className="mb-6 flex flex-col gap-2 sm:flex-row" role="search">
        <label htmlFor="user-q" className="sr-only">
          Search by name or email
        </label>
        <input id="user-q" name="q" defaultValue={q} placeholder="Search by name or email" className={`${input} sm:max-w-sm`} />
        <button type="submit" className={btnGhost}>
          Search
        </button>
        {q ? (
          <Link href="/admin/users" className="self-center text-sm link">
            Clear
          </Link>
        ) : null}
      </form>

      <p className="mb-3 text-sm text-ink-muted">
        {n} {n === 1 ? "account" : "accounts"}
        {q ? ` matching “${q}”` : ""}. Administrators are managed on the <Link href="/admin/admins" className="link">Administrators</Link> page.
      </p>

      {rows.length ? (
        <TableWrap label="Member accounts">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Joined</th>
              <th>Country · school</th>
              <th>Role</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => {
              const status = u.status ?? "active";
              const role = u.is_admin ? "administrator" : (u.role ?? "member");
              return (
                <tr key={u.id}>
                  <td className="font-medium text-navy">{u.name}</td>
                  <td className="break-all">{u.email}</td>
                  <td className="whitespace-nowrap">{fmtDate(u.createdAt)}</td>
                  <td>{[u.country, u.institution].filter(Boolean).join(" · ") || "—"}</td>
                  <td>
                    <Badge tone={u.is_admin ? "info" : role === "judge" ? "warn" : "neutral"}>{role}</Badge>
                  </td>
                  <td>
                    <Badge tone={status === "active" ? "good" : "bad"}>{status}</Badge>
                  </td>
                  <td>
                    {u.is_admin ? (
                      <Link href="/admin/admins" className="text-xs link">
                        Manage administrators
                      </Link>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        <form action={addAdmin}>
                          <input type="hidden" name="email" value={u.email} />
                          <button type="submit" className="text-xs link">
                            Make admin
                          </button>
                        </form>
                        <form action={updateUser}>
                          <input type="hidden" name="userId" value={u.id} />
                          <input type="hidden" name="back" value={here} />
                          <input type="hidden" name="op" value={role === "judge" ? "role-member" : "role-judge"} />
                          <button type="submit" className="text-xs link">
                            {role === "judge" ? "Make member" : "Make judge"}
                          </button>
                        </form>
                        <form action={updateUser}>
                          <input type="hidden" name="userId" value={u.id} />
                          <input type="hidden" name="back" value={here} />
                          <input type="hidden" name="op" value={status === "active" ? "suspend" : "reactivate"} />
                          <button type="submit" className={`text-xs ${status === "active" ? "text-rust underline" : "link"}`}>
                            {status === "active" ? "Suspend" : "Reactivate"}
                          </button>
                        </form>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </TableWrap>
      ) : (
        <Empty>{q ? "No accounts match that search." : "No accounts yet."}</Empty>
      )}

      {pages > 1 ? (
        <nav aria-label="Pages" className="mt-6 flex items-center gap-4 text-sm">
          {page > 1 ? <Link href={pageHref(page - 1)} className="link">← Previous</Link> : null}
          <span className="text-ink-muted">
            Page {page} of {pages}
          </span>
          {page < pages ? <Link href={pageHref(page + 1)} className="link">Next →</Link> : null}
        </nav>
      ) : null}
    </>
  );
}
