import Link from "next/link";
import { AdminTitle, Badge, Empty, Flash, TableWrap, btnGhost, btnPrimary, fmtDate, input } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/admin-auth";
import { query } from "@/lib/server/db";

export const metadata = { title: "Content" };

const KINDS = { article: "Articles", paper: "Working Papers", brief: "Weekly Briefs" } as const;
type Kind = keyof typeof KINDS;
const STATUSES = { all: "All", published: "Published", scheduled: "Scheduled", draft: "Drafts" } as const;
type Status = keyof typeof STATUSES;

type Row = { id: string; slug: string; title: string; status: string; published_at: Date | null; updated_at: Date; featured: boolean; category: string | null; sort_number: number | null };

export default async function ContentList({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const kind: Kind = sp.kind && sp.kind in KINDS ? (sp.kind as Kind) : "article";
  const status: Status = sp.status && sp.status in STATUSES ? (sp.status as Status) : "all";
  const q = (sp.q ?? "").trim().slice(0, 100);

  const cond = ["p.kind = $1", "p.status <> 'deleted'"];
  const params: unknown[] = [kind];
  if (status === "published") cond.push("p.status = 'published' and p.published_at <= now()");
  if (status === "scheduled") cond.push("p.status = 'published' and p.published_at > now()");
  if (status === "draft") cond.push("p.status = 'draft'");
  if (q) {
    params.push(`%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`);
    cond.push(`(p.title ilike $${params.length} or p.author ilike $${params.length} or p.slug ilike $${params.length})`);
  }
  const rows = await query<Row>(
    `select p.id, p.slug, p.title, p.status, p.published_at, p.updated_at, p.featured, c.name as category, p.sort_number
     from posts p left join post_categories c on c.id = p.category_id
     where ${cond.join(" and ")}
     order by (p.status = 'draft') desc, p.published_at desc nulls first, p.sort_number asc nulls last
     limit 300`,
    params,
  );
  const href = (o: Partial<{ status: Status; q: string }>) => {
    const u = new URLSearchParams({ kind });
    const s = o.status ?? status;
    if (s !== "all") u.set("status", s);
    const qq = o.q ?? q;
    if (qq) u.set("q", qq);
    return `/admin/content?${u.toString()}`;
  };
  const publicPath = kind === "article" ? "/articles" : kind === "paper" ? "/papers" : "/briefs";
  const now = new Date();

  return (
    <>
      <AdminTitle eyebrow="Publishing" title={KINDS[kind]}>
        <Link href={`/admin/content/new?kind=${kind}`} className={btnPrimary}>
          New {kind === "article" ? "article" : kind === "paper" ? "working paper" : "brief"}
        </Link>
      </AdminTitle>
      <Flash msg={sp.msg} error={sp.error} />

      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <nav aria-label="Filter by status" className="flex flex-wrap gap-1">
          {(Object.keys(STATUSES) as Status[]).map((s) => (
            <Link
              key={s}
              href={href({ status: s })}
              aria-current={s === status ? "page" : undefined}
              className={`inline-flex min-h-9 items-center rounded-full px-4 text-sm ${s === status ? "bg-navy text-cream" : "border border-cream-400 text-navy hover:border-navy"}`}
            >
              {STATUSES[s]}
            </Link>
          ))}
        </nav>
        <form role="search" className="flex gap-2">
          <input type="hidden" name="kind" value={kind} />
          {status !== "all" ? <input type="hidden" name="status" value={status} /> : null}
          <label htmlFor="content-q" className="sr-only">
            Search titles and authors
          </label>
          <input id="content-q" name="q" defaultValue={q} placeholder="Search titles and authors" className={`${input} md:w-72`} />
          <button type="submit" className={btnGhost}>
            Search
          </button>
        </form>
      </div>

      {rows.length ? (
        <TableWrap label={`${KINDS[kind]} list`}>
          <thead>
            <tr>
              <th>Title</th>
              {kind === "article" ? <th>Category</th> : null}
              <th>Status</th>
              <th>Published</th>
              <th>Updated</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const scheduled = r.status === "published" && r.published_at !== null && r.published_at > now;
              const live = r.status === "published" && !scheduled;
              return (
                <tr key={r.id}>
                  <td>
                    <Link href={`/admin/content/${r.id}`} className="font-medium text-navy hover:underline">
                      {kind === "paper" && r.sort_number !== null ? `No. ${r.sort_number} · ` : ""}
                      {r.title}
                    </Link>
                    {r.featured ? (
                      <span className="ml-2">
                        <Badge tone="info">Featured</Badge>
                      </span>
                    ) : null}
                    <div className="font-mono text-xs text-ink-muted">/{r.slug}</div>
                  </td>
                  {kind === "article" ? <td>{r.category ?? "—"}</td> : null}
                  <td>
                    <Badge tone={live ? "good" : scheduled ? "warn" : "neutral"}>{live ? "Published" : scheduled ? "Scheduled" : "Draft"}</Badge>
                  </td>
                  <td className="whitespace-nowrap">{r.published_at ? fmtDate(r.published_at, scheduled) : "—"}</td>
                  <td className="whitespace-nowrap">{fmtDate(r.updated_at)}</td>
                  <td className="whitespace-nowrap text-right">
                    <Link href={`/admin/content/${r.id}`} className="link text-sm">
                      Edit
                    </Link>
                    {live ? (
                      <a href={`${publicPath}/${r.slug}`} className="link ml-3 text-sm" target="_blank" rel="noreferrer">
                        View
                      </a>
                    ) : (
                      <Link href={`/admin/content/${r.id}/preview`} className="link ml-3 text-sm">
                        Preview
                      </Link>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </TableWrap>
      ) : (
        <Empty>{q || status !== "all" ? "Nothing matches these filters." : `No ${KINDS[kind].toLowerCase()} yet.`}</Empty>
      )}
    </>
  );
}
