import "server-only";
import { cache } from "react";
import { getAllArticles, getAllBriefs, getAllPapers, ARTICLE_PARTS, type Brief, type Paper } from "@/lib/content";
import { databaseUrl, query } from "./db";

/**
 * Articles, working papers and weekly briefs.
 * The database is the source of truth (managed in /admin). When no database is
 * connected (local builds and tests), the files in /content are used instead.
 * Only published posts whose publication time has passed are ever returned here;
 * drafts and scheduled posts are reachable only from the admin dashboard.
 */

export type PostKind = "article" | "paper" | "brief";
export type Category = { id: number; slug: string; name: string; description: string; count?: number };

export type Post = {
  id: string;
  kind: PostKind;
  slug: string;
  title: string;
  subtitle: string;
  summary: string;
  body: string;
  author: string;
  category: { slug: string; name: string } | null;
  coverUrl: string;
  coverAlt: string;
  publishedAt: string; // ISO
  featured: boolean;
  refs: string[];
  tags: string[];
  meta: Record<string, unknown>;
  number: number | null;
  words: number;
  readingMinutes: number;
};

export const INSTITUTIONAL_BYLINE = "Silk Road Economic Institute";
export const KIND_LABEL: Record<PostKind, string> = { article: "Article", paper: "Working paper", brief: "Weekly brief" };
export const kindPath = (kind: PostKind) => (kind === "article" ? "/articles" : kind === "paper" ? "/papers" : "/briefs");
export const postUrl = (p: { kind: PostKind; slug: string }) => `${kindPath(p.kind)}/${p.slug}`;

const hasDb = () => Boolean(databaseUrl());

function stats(body: string) {
  const words = body.split(/\s+/).filter(Boolean).length;
  return { words, readingMinutes: Math.max(1, Math.round(words / 220)) };
}

type Row = {
  id: string; kind: PostKind; slug: string; title: string; subtitle: string; summary: string; body: string; author: string;
  cat_slug: string | null; cat_name: string | null; cover_url: string; cover_media_id: string | null; cover_alt: string;
  published_at: Date | null; featured: boolean; refs: string[]; tags: string[]; meta: Record<string, unknown>; sort_number: number | null;
};

const SELECT = `select p.id, p.kind, p.slug, p.title, p.subtitle, p.summary, p.body, p.author, c.slug as cat_slug, c.name as cat_name,
  p.cover_url, p.cover_media_id, p.cover_alt, p.published_at, p.featured, p.refs, p.tags, p.meta, p.sort_number
  from posts p left join post_categories c on c.id = p.category_id`;
const PUBLIC = `p.status = 'published' and p.published_at <= now()`;

function fromRow(r: Row): Post {
  return {
    id: r.id, kind: r.kind, slug: r.slug, title: r.title, subtitle: r.subtitle, summary: r.summary, body: r.body, author: r.author,
    category: r.cat_slug ? { slug: r.cat_slug, name: r.cat_name ?? "" } : null,
    coverUrl: r.cover_media_id ? `/media/${r.cover_media_id}` : r.cover_url, coverAlt: r.cover_alt,
    publishedAt: (r.published_at ?? new Date()).toISOString(), featured: r.featured, refs: r.refs ?? [], tags: r.tags ?? [],
    meta: r.meta ?? {}, number: r.sort_number, ...stats(r.body),
  };
}

/* ---------- File fallback (no database) ---------- */

const PART_CATEGORY: Record<string, { slug: string; name: string }> = {
  "understanding-migration": { slug: "migration-economics", name: "Migration Economics" },
  "central-asia": { slug: "central-asian-economies", name: "Central Asian Economies" },
};

function filePosts(): Post[] {
  const articles: Post[] = getAllArticles().map((a) => ({
    id: `file:article:${a.slug}`, kind: "article", slug: a.slug, title: a.title, subtitle: "", summary: a.summary, body: a.body, author: "",
    category: PART_CATEGORY[a.part] ?? null, coverUrl: "", coverAlt: "", publishedAt: "2026-12-03T11:00:00.000Z", featured: a.number <= 2,
    refs: a.sources, tags: [], meta: { part: a.part, number: a.number }, number: a.number, ...stats(a.body),
  }));
  const papers: Post[] = getAllPapers().map((p) => ({
    id: `file:paper:${p.slug}`, kind: "paper", slug: p.slug, title: p.title, subtitle: "", summary: p.abstract, body: p.body,
    author: p.authors.join(", "), category: PART_CATEGORY["understanding-migration"], coverUrl: "", coverAlt: "",
    publishedAt: "2026-11-23T09:00:00.000Z", featured: true, refs: [], tags: p.keywords,
    meta: { ...p, body: undefined }, number: p.paperNumber, ...stats(p.body),
  }));
  const briefs: Post[] = getAllBriefs().map((b) => ({
    id: `file:brief:${b.slug}`, kind: "brief", slug: b.slug, title: b.title, subtitle: "", summary: b.summary, body: b.body, author: b.author,
    category: null, coverUrl: b.coverImage ?? "", coverAlt: b.coverAlt ?? "", publishedAt: `${b.date}T09:00:00.000Z`, featured: false,
    refs: [], tags: b.tags, meta: {}, number: null, ...stats(b.body),
  }));
  return [...articles, ...papers, ...briefs];
}

/* ---------- Public API ---------- */

function order(kind: PostKind, list: Post[]) {
  if (kind === "paper") return list.sort((a, b) => (b.number ?? 0) - (a.number ?? 0));
  return list.sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : a.publishedAt > b.publishedAt ? -1 : (a.number ?? 0) - (b.number ?? 0)));
}

/** All published posts of a kind, newest first (articles with equal dates keep their series order). */
export const listPosts = cache(async (kind: PostKind): Promise<Post[]> => {
  if (hasDb()) {
    try {
      const rows = await query<Row>(`${SELECT} where p.kind = $1 and ${PUBLIC}`, [kind]);
      return order(kind, rows.map(fromRow));
    } catch (e) {
      console.error("[posts] database read failed, using files:", (e as Error).message);
    }
  }
  return order(kind, filePosts().filter((p) => p.kind === kind));
});

export const getPost = cache(async (kind: PostKind, slug: string): Promise<Post | null> => {
  return (await listPosts(kind)).find((p) => p.slug === slug) ?? null;
});

export const listAllPublic = cache(async () => {
  const [a, p, b] = await Promise.all([listPosts("article"), listPosts("paper"), listPosts("brief")]);
  return [...a, ...p, ...b];
});

export async function featuredPosts(limit = 4) {
  const all = await listAllPublic();
  const featured = all.filter((p) => p.featured);
  const rest = all.filter((p) => !p.featured).sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : -1));
  return [...featured, ...rest].slice(0, limit);
}

export const listCategories = cache(async (): Promise<Category[]> => {
  const articles = await listPosts("article");
  const counts = new Map<string, number>();
  for (const a of articles) if (a.category) counts.set(a.category.slug, (counts.get(a.category.slug) ?? 0) + 1);
  if (hasDb()) {
    try {
      const rows = await query<Category>("select id, slug, name, description from post_categories order by sort, name");
      return rows.map((c) => ({ ...c, count: counts.get(c.slug) ?? 0 }));
    } catch {
      /* fall through */
    }
  }
  return Object.values(PART_CATEGORY).map((c, i) => ({ id: i + 1, slug: c.slug, name: c.name, description: "", count: counts.get(c.slug) ?? 0 }));
});

export async function relatedPosts(post: Post, limit = 3) {
  const all = await listPosts(post.kind);
  const others = all.filter((p) => p.slug !== post.slug);
  const same = others.filter((p) => p.category && post.category && p.category.slug === post.category.slug);
  const byTag = others.filter((p) => !same.includes(p) && p.tags.some((t) => post.tags.includes(t)));
  return [...same, ...byTag, ...others.filter((p) => !same.includes(p) && !byTag.includes(p))].slice(0, limit);
}

/** Previous and next article in series order. */
export async function adjacentArticles(slug: string) {
  const all = [...(await listPosts("article"))].sort((a, b) => (a.number ?? 1e9) - (b.number ?? 1e9));
  const i = all.findIndex((a) => a.slug === slug);
  return i === -1 ? {} : { prev: all[i - 1], next: all[i + 1], index: i + 1, total: all.length };
}

/* ---------- Adapters for the existing paper and brief components ---------- */

export function asPaper(p: Post): Paper {
  const m = p.meta as Partial<Paper>;
  const authors = Array.isArray(m.authors) && m.authors.length ? m.authors : p.author ? p.author.split(/,\s*/) : [INSTITUTIONAL_BYLINE];
  return {
    slug: p.slug, title: p.title, paperNumber: Number(m.paperNumber ?? p.number ?? 0), authors,
    date: String(m.date || p.publishedAt.slice(0, 4)), abstract: p.summary, pdfPath: String(m.pdfPath ?? ""),
    pdfExists: Boolean(m.pdfPath), keywords: p.tags.length ? p.tags : (m.keywords ?? []), forumEdition: m.forumEdition || undefined,
    note: m.note || undefined, originalPublication: m.originalPublication || undefined, originalUrl: m.originalUrl || undefined,
    researchPeriod: m.researchPeriod || undefined, findings: Array.isArray(m.findings) ? m.findings : [], body: p.body,
  };
}

export function asBrief(p: Post): Brief {
  return {
    slug: p.slug, title: p.title, date: p.publishedAt.slice(0, 10), author: p.author || INSTITUTIONAL_BYLINE, summary: p.summary,
    tags: p.tags, coverImage: p.coverUrl || undefined, coverAlt: p.coverAlt || undefined, body: p.body,
  };
}

export const listPapers = async () => (await listPosts("paper")).map(asPaper);
export const listBriefs = async () => (await listPosts("brief")).map(asBrief);

export { ARTICLE_PARTS };
