import Link from "next/link";
import { AdminTitle, Flash } from "@/components/admin/ui";
import { PostForm } from "@/components/admin/PostForm";
import { requireAdmin } from "@/lib/server/admin-auth";
import { query } from "@/lib/server/db";
import { loadCategories } from "../data";

export const metadata = { title: "New post" };

const LABEL = { article: "article", paper: "working paper", brief: "weekly brief" } as const;

export default async function NewPost({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const kind = sp.kind === "paper" || sp.kind === "brief" ? sp.kind : "article";
  const categories = await loadCategories();
  let nextNumber: number | null = null;
  if (kind === "paper") {
    const [r] = await query<{ n: number | null }>("select max(sort_number) as n from posts where kind = 'paper' and status <> 'deleted'");
    nextNumber = r?.n === null || r?.n === undefined ? 0 : r.n + 1;
  }
  return (
    <>
      <p className="mb-2 text-sm">
        <Link href={`/admin/content?kind=${kind}`} className="link">
          ← All {kind === "paper" ? "working papers" : `${LABEL[kind]}s`}
        </Link>
      </p>
      <AdminTitle eyebrow="New" title={`New ${LABEL[kind]}`} />
      <Flash error={sp.error} />
      <PostForm
        categories={categories}
        v={{
          kind, title: "", slug: "", subtitle: "", summary: "", author: "", body: "", categoryId: null, coverMediaId: null, coverUrl: "",
          coverAlt: "", featured: false, refs: [], tags: [], status: "draft", publishedAt: null, meta: {}, sortNumber: nextNumber,
        }}
      />
    </>
  );
}
