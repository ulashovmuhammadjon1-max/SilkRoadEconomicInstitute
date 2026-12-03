import "server-only";
import { query } from "@/lib/server/db";
import type { PostFormValues } from "@/components/admin/PostForm";

export async function loadCategories() {
  return query<{ id: number; name: string }>("select id, name from post_categories order by sort, name");
}

type Row = {
  id: string; kind: PostFormValues["kind"]; slug: string; title: string; subtitle: string; summary: string; body: string; author: string;
  category_id: number | null; cover_media_id: string | null; cover_url: string; cover_alt: string; featured: boolean; refs: string[];
  tags: string[]; status: "draft" | "published"; published_at: Date | null; meta: Record<string, unknown>; sort_number: number | null;
};

export async function loadPost(id: string): Promise<PostFormValues | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const rows = await query<Row>(
    `select id, kind, slug, title, subtitle, summary, body, author, category_id, cover_media_id, cover_url, cover_alt, featured, refs, tags,
       status, published_at, meta, sort_number from posts where id = $1 and status <> 'deleted'`,
    [id],
  );
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id, kind: r.kind, title: r.title, slug: r.slug, subtitle: r.subtitle, summary: r.summary, author: r.author, body: r.body,
    categoryId: r.category_id, coverMediaId: r.cover_media_id, coverUrl: r.cover_url, coverAlt: r.cover_alt, featured: r.featured,
    refs: r.refs ?? [], tags: r.tags ?? [], status: r.status, publishedAt: r.published_at, meta: r.meta ?? {}, sortNumber: r.sort_number,
  };
}
