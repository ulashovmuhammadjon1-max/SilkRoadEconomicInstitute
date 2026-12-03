import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticleReader } from "@/components/articles/ArticleReader";
import { getPost, listPosts } from "@/lib/server/posts";

type Props = { params: Promise<{ slug: string }> };

export const revalidate = 300;

export async function generateStaticParams() {
  return (await listPosts("article")).map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await getPost("article", (await params).slug);
  if (!a) return {};
  return {
    title: a.title,
    description: a.summary,
    alternates: { canonical: `/articles/${a.slug}` },
    openGraph: { type: "article", url: `/articles/${a.slug}`, title: a.title, description: a.summary, publishedTime: a.publishedAt },
  };
}

export default async function ArticlePage({ params }: Props) {
  const a = await getPost("article", (await params).slug);
  if (!a) notFound();
  return <ArticleReader a={a} />;
}
