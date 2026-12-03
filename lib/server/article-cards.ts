import "server-only";
import type { CardPost } from "@/components/articles/ArticleCard";
import { INSTITUTIONAL_BYLINE, type Post } from "./posts";

export const toCard = (p: Post): CardPost => ({
  slug: p.slug,
  title: p.title,
  summary: p.summary,
  byline: p.author || INSTITUTIONAL_BYLINE,
  date: p.publishedAt,
  category: p.category,
  minutes: p.readingMinutes,
  coverUrl: p.coverUrl,
  coverAlt: p.coverAlt,
  number: p.number,
});
