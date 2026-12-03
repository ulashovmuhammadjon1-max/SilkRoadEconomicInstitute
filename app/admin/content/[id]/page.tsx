import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminTitle, Flash } from "@/components/admin/ui";
import { PostForm } from "@/components/admin/PostForm";
import { requireAdmin } from "@/lib/server/admin-auth";
import { loadCategories, loadPost } from "../data";

export const metadata = { title: "Edit post" };

const LABEL = { article: "Article", paper: "Working paper", brief: "Weekly brief" } as const;

export default async function EditPost({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [post, categories] = await Promise.all([loadPost(id), loadCategories()]);
  if (!post) notFound();
  return (
    <>
      <p className="mb-2 text-sm">
        <Link href={`/admin/content?kind=${post.kind}`} className="link">
          ← All {post.kind === "paper" ? "working papers" : post.kind === "brief" ? "weekly briefs" : "articles"}
        </Link>
      </p>
      <AdminTitle eyebrow={LABEL[post.kind]} title={post.title} />
      <Flash msg={sp.msg} error={sp.error} />
      <PostForm v={post} categories={categories} />
    </>
  );
}
