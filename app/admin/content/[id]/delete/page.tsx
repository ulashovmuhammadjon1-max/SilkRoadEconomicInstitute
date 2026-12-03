import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminTitle, Flash, btnDanger, fieldLabel, input } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/admin-auth";
import { deletePost } from "../../actions";
import { loadPost } from "../../data";

export const metadata = { title: "Delete post" };

export default async function DeletePostPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const post = await loadPost(id);
  if (!post) notFound();
  return (
    <>
      <AdminTitle eyebrow="Delete" title={`Delete “${post.title}”?`} />
      <Flash error={sp.error} />
      <div className="max-w-xl space-y-4">
        <p className="text-ink-soft">
          The post is removed from the website, search and members&rsquo; libraries straight away. This cannot be undone from the dashboard.
          To hide it temporarily instead, open it and choose <strong>Unpublish</strong>.
        </p>
        <form action={deletePost} className="space-y-4 border border-rust/40 bg-white p-4">
          <input type="hidden" name="id" value={post.id} />
          <div>
            <label htmlFor="confirm" className={fieldLabel}>
              Type DELETE to confirm
            </label>
            <input id="confirm" name="confirm" required autoComplete="off" className={input} />
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button type="submit" className={btnDanger}>
              Delete permanently
            </button>
            <Link href={`/admin/content/${post.id}`} className="link text-sm">
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </>
  );
}
