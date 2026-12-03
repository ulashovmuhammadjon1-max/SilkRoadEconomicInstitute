import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticleReader } from "@/components/articles/ArticleReader";
import { features } from "@/lib/features";
import { getPost } from "@/lib/server/posts";
import { requireUser } from "@/lib/server/session";

type Props = { params: Promise<{ slug: string }> };
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await getPost("article", (await params).slug);
  return { title: a?.title ?? "Article", robots: { index: false }, alternates: a ? { canonical: `/articles/${a.slug}` } : undefined };
}

export default async function MemberArticle({ params }: Props) {
  if (!features.accounts) notFound();
  const { slug } = await params;
  await requireUser(`/dashboard/articles/${slug}`);
  const a = await getPost("article", slug);
  if (!a) notFound();
  return (
    <div className="pb-16">
      <ArticleReader a={a} base="/dashboard/articles" />
    </div>
  );
}
