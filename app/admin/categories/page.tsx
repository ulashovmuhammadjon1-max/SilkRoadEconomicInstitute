import { AdminTitle, Empty, Flash, Section, btnDanger, btnGhost, btnPrimary, fieldLabel, input } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/admin-auth";
import { query } from "@/lib/server/db";
import { deleteCategory, saveCategory } from "../actions";

export const metadata = { title: "Categories" };

type Row = { id: number; slug: string; name: string; description: string; sort: number; published: number; total: number };

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const rows = await query<Row>(
    `select c.id, c.slug, c.name, c.description, c.sort,
       count(p.id) filter (where p.status = 'published' and p.published_at <= now())::int as published,
       count(p.id) filter (where p.status <> 'deleted')::int as total
     from post_categories c left join posts p on p.category_id = c.id
     group by c.id order by c.sort, c.name`,
  );
  return (
    <>
      <AdminTitle eyebrow="Publishing" title="Categories" />
      <Flash msg={sp.msg} error={sp.error} />
      <p className="mb-6 max-w-2xl text-sm text-ink-soft">
        Categories group articles on the Articles page. A category with no published articles is shown with a short note instead of an empty list.
      </p>

      <Section title="Add a category">
        <form action={saveCategory} className="grid gap-3 border border-cream-300 bg-white p-4 md:grid-cols-[2fr_1.4fr_3fr_80px_auto] md:items-end">
          <div>
            <label htmlFor="new-name" className={fieldLabel}>Name</label>
            <input id="new-name" name="name" required minLength={2} maxLength={80} className={input} />
          </div>
          <div>
            <label htmlFor="new-slug" className={fieldLabel}>Address</label>
            <input id="new-slug" name="slug" placeholder="from the name" className={`${input} font-mono`} />
          </div>
          <div>
            <label htmlFor="new-desc" className={fieldLabel}>Description</label>
            <input id="new-desc" name="description" maxLength={400} className={input} />
          </div>
          <div>
            <label htmlFor="new-sort" className={fieldLabel}>Order</label>
            <input id="new-sort" name="sort" type="number" min={0} max={999} defaultValue={(rows.at(-1)?.sort ?? 0) + 1} className={input} />
          </div>
          <button type="submit" className={btnPrimary}>Add</button>
        </form>
      </Section>

      <Section title="All categories">
        {rows.length ? (
          <ul className="space-y-3">
            {rows.map((c) => (
              <li key={c.id} className="border border-cream-300 bg-white p-4">
                <form action={saveCategory} className="grid gap-3 md:grid-cols-[2fr_1.4fr_3fr_80px_auto] md:items-end">
                  <input type="hidden" name="id" value={c.id} />
                  <div>
                    <label htmlFor={`name-${c.id}`} className={fieldLabel}>Name</label>
                    <input id={`name-${c.id}`} name="name" defaultValue={c.name} required className={input} />
                  </div>
                  <div>
                    <label htmlFor={`slug-${c.id}`} className={fieldLabel}>Address</label>
                    <input id={`slug-${c.id}`} name="slug" defaultValue={c.slug} className={`${input} font-mono`} />
                  </div>
                  <div>
                    <label htmlFor={`desc-${c.id}`} className={fieldLabel}>Description</label>
                    <input id={`desc-${c.id}`} name="description" defaultValue={c.description} className={input} />
                  </div>
                  <div>
                    <label htmlFor={`sort-${c.id}`} className={fieldLabel}>Order</label>
                    <input id={`sort-${c.id}`} name="sort" type="number" min={0} max={999} defaultValue={c.sort} className={input} />
                  </div>
                  <button type="submit" className={btnGhost}>Save</button>
                </form>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-cream-200 pt-3 text-sm">
                  <span className="text-ink-muted">
                    {c.published} published · {c.total} in total
                  </span>
                  <details>
                    <summary className="cursor-pointer text-rust underline">Delete…</summary>
                    <form action={deleteCategory} className="mt-2 flex flex-wrap items-center gap-3">
                      <input type="hidden" name="id" value={c.id} />
                      <label className="flex items-center gap-2">
                        <input type="checkbox" name="confirm" value="yes" required className="h-4 w-4" />
                        {c.total ? `Yes, delete it (its ${c.total} post${c.total === 1 ? "" : "s"} become uncategorised)` : "Yes, delete it"}
                      </label>
                      <button type="submit" className={btnDanger}>Delete</button>
                    </form>
                  </details>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No categories yet.</Empty>
        )}
      </Section>
    </>
  );
}
