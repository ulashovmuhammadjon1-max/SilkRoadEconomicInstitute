import { getPost, listPosts } from "@/lib/server/posts";
import { ogImage, ogSize } from "@/lib/og";

export const alt = "SREI article";
export const size = ogSize;
export const contentType = "image/png";

export async function generateStaticParams() {
  return (await listPosts("article")).map((a) => ({ slug: a.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const a = await getPost("article", (await params).slug);
  return ogImage({ eyebrow: `SREI Articles${a?.category ? ` · ${a.category.name}` : ""}`, title: a?.title ?? "Article" });
}
