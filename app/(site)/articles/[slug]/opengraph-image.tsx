import { getAllArticles, getArticle } from "@/lib/content";
import { ogImage, ogSize } from "@/lib/og";

export const alt = "SREI article";
export const size = ogSize;
export const contentType = "image/png";

export function generateStaticParams() {
  return getAllArticles().map((a) => ({ slug: a.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const a = getArticle((await params).slug);
  return ogImage({ eyebrow: `SREI Articles · No. ${a?.number ?? ""}`, title: a?.title ?? "Article" });
}
