import Link from "next/link";
import { notFound } from "next/navigation";
import { Mdx } from "@/components/Mdx";
import { Badge } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/admin-auth";
import { query } from "@/lib/server/db";
import { loadPost } from "../../data";

export const metadata = { title: "Preview" };

/** Shows a draft (or any post) exactly as its text will render, without publishing it. */
export default async function PreviewPost({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const post = await loadPost((await params).id);
  if (!post) notFound();
  const cat = post.categoryId ? (await query<{ name: string }>("select name from post_categories where id = $1", [post.categoryId]))[0]?.name : null;
  const cover = post.coverMediaId ? `/media/${post.coverMediaId}` : post.coverUrl;
  const words = post.body.split(/\s+/).filter(Boolean).length;
  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border border-gold bg-white px-4 py-3 text-sm">
        <span>
          <Badge tone="warn">Preview</Badge> <span className="ml-2 text-ink-soft">Only administrators can see this page.</span>
        </span>
        <Link href={`/admin/content/${post.id}`} className="link">
          Back to editing
        </Link>
      </div>
      <article className="mx-auto max-w-measure">
        <p className="label">{[cat, `${Math.max(1, Math.round(words / 220))} min read`].filter(Boolean).join(" · ")}</p>
        <h1 className="mt-3 font-serif text-h2 text-navy">{post.title}</h1>
        {post.subtitle ? <p className="mt-3 text-lead text-ink-soft">{post.subtitle}</p> : null}
        <p className="mt-4 text-sm text-ink-muted">{post.author || "Silk Road Economic Institute"}</p>
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt={post.coverAlt} className="mt-8 w-full" />
        ) : null}
        {post.summary ? <p className="mt-8 border-l-2 border-turquoise pl-4 text-ink-soft">{post.summary}</p> : null}
        <div className="mt-8">
          <Mdx source={post.body} variant={post.kind === "article" ? "article" : "plain"} />
        </div>
        {post.refs.length ? (
          <section className="mt-12 border-t border-cream-300 pt-6">
            <h2 className="font-serif text-2xl text-navy">References</h2>
            <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-ink-soft">
              {post.refs.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ol>
          </section>
        ) : null}
      </article>
    </>
  );
}
