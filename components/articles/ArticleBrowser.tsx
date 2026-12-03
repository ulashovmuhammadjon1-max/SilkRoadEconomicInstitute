"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { ArticleCard, type CardPost } from "./ArticleCard";

const SORTS = [
  { key: "newest", label: "Newest first" },
  { key: "oldest", label: "Oldest first" },
  { key: "series", label: "Reading order" },
  { key: "title", label: "Title A–Z" },
] as const;

/** Search, category filter and sorting for the article list. State lives in the URL, so results can be shared. */
export function ArticleBrowser({ articles, categories, base }: { articles: CardPost[]; categories: { slug: string; name: string; count: number }[]; base?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const q = sp.get("q") ?? "";
  const cat = sp.get("category") ?? "";
  const sort = (SORTS.find((s) => s.key === sp.get("sort"))?.key ?? "newest") as (typeof SORTS)[number]["key"];

  const set = (k: string, v: string) => {
    const next = new URLSearchParams(sp.toString());
    if (v) next.set(k, v);
    else next.delete(k);
    router.replace(`${pathname}${next.size ? `?${next}` : ""}#browse`, { scroll: false });
  };

  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const list = articles.filter((a) => {
      if (cat && a.category?.slug !== cat) return false;
      if (!words.length) return true;
      const hay = `${a.title} ${a.summary} ${a.byline} ${a.category?.name ?? ""}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
    const byDate = (x: CardPost, y: CardPost) => (x.date < y.date ? -1 : x.date > y.date ? 1 : (x.number ?? 0) - (y.number ?? 0));
    return [...list].sort((x, y) =>
      sort === "title" ? x.title.localeCompare(y.title) : sort === "series" ? (x.number ?? 1e9) - (y.number ?? 1e9) : sort === "oldest" ? byDate(x, y) : -byDate(x, y) || (x.number ?? 0) - (y.number ?? 0),
    );
  }, [articles, q, cat, sort]);

  return (
    <div id="browse" className="scroll-mt-28">
      <div className="grid gap-4 border-b border-cream-300 pb-6 md:grid-cols-12 md:items-end">
        <label className="md:col-span-6">
          <span className="label">Search articles</span>
          <input
            type="search"
            defaultValue={q}
            onChange={(e) => set("q", e.target.value.trim())}
            placeholder="Title, author, topic or keyword"
            className="mt-2 block min-h-12 w-full border border-cream-400 bg-paper px-4 text-ink outline-none focus:border-navy"
          />
        </label>
        <label className="md:col-span-3">
          <span className="label">Category</span>
          <select value={cat} onChange={(e) => set("category", e.target.value)} className="mt-2 block min-h-12 w-full border border-cream-400 bg-paper px-3 text-ink">
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug} disabled={c.count === 0}>
                {c.name} ({c.count})
              </option>
            ))}
          </select>
        </label>
        <label className="md:col-span-3">
          <span className="label">Sort</span>
          <select value={sort} onChange={(e) => set("sort", e.target.value === "newest" ? "" : e.target.value)} className="mt-2 block min-h-12 w-full border border-cream-400 bg-paper px-3 text-ink">
            {SORTS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p aria-live="polite" className="mt-4 text-sm text-ink-muted">
        {shown.length === articles.length ? `${articles.length} articles` : `${shown.length} of ${articles.length} articles`}
      </p>
      {shown.length === 0 ? (
        <div className="mt-6 bg-cream-50 p-8">
          <p className="font-serif text-h3 text-midnight">No articles match</p>
          <p className="mt-2 text-ink-soft">Try a different word, or clear the category filter.</p>
          <button type="button" onClick={() => router.replace(pathname, { scroll: false })} className="btn btn-ghost mt-4 min-h-11">
            Clear filters
          </button>
        </div>
      ) : (
        <ul className="mt-6 grid gap-x-10 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
          {shown.map((a) => (
            <li key={a.slug}>
              <ArticleCard a={a} base={base} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
