import type { MetadataRoute } from "next";
import { listCategories, listPapers, listBriefs, listPosts } from "@/lib/server/posts";
import { absoluteUrl } from "@/lib/site";
import { BRIEF_TAGS, tagToSlug } from "@/lib/tags";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticPages = ["/", "/papers", "/briefs", "/articles", "/forum", "/competition", "/about", "/contact", "/privacy", "/terms"].map((p) => ({
    url: absoluteUrl(p),
    lastModified: now,
  }));
  const papers = (await listPapers()).map((p) => ({
    url: absoluteUrl(`/papers/${p.slug}`),
    lastModified: /^\d{4}-\d{2}-\d{2}$/.test(p.date) ? new Date(p.date) : now,
  }));
  const briefs = (await listBriefs()).map((b) => ({ url: absoluteUrl(`/briefs/${b.slug}`), lastModified: new Date(b.date) }));
  const tags = BRIEF_TAGS.map((t) => ({ url: absoluteUrl(`/briefs/tag/${tagToSlug(t)}`), lastModified: now }));
  const articles = (await listPosts("article")).map((a) => ({ url: absoluteUrl(`/articles/${a.slug}`), lastModified: new Date(a.publishedAt) }));
  const categories = (await listCategories()).filter((c) => (c.count ?? 0) > 0).map((c) => ({ url: absoluteUrl(`/articles/category/${c.slug}`), lastModified: now }));
  return [...staticPages, ...papers, ...briefs, ...articles, ...categories, ...tags];
}
