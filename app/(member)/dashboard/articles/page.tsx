import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArticleBrowser } from "@/components/articles/ArticleBrowser";
import { AppPageHeader } from "@/components/member/AppPageHeader";
import { Glyph } from "@/components/ornaments/Glyph";
import { features } from "@/lib/features";
import { toCard } from "@/lib/server/article-cards";
import { recentViews } from "@/lib/server/member";
import { listCategories, listPosts } from "@/lib/server/posts";
import { requireUser } from "@/lib/server/session";

export const metadata: Metadata = { title: "Articles", robots: { index: false } };
export const dynamic = "force-dynamic";

const BASE = "/dashboard/articles";

export default async function MemberArticles() {
  if (!features.accounts) notFound();
  const user = await requireUser(BASE);
  const [articles, categories, views] = await Promise.all([listPosts("article"), listCategories(), recentViews(user.id, 12)]);
  const cards = articles.map(toCard);
  const withPosts = categories.filter((c) => (c.count ?? 0) > 0);
  const recent = views
    .filter((v) => v.kind === "article")
    .map((v) => articles.find((a) => a.slug === v.slug))
    .filter((a): a is NonNullable<typeof a> => Boolean(a))
    .slice(0, 3);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 md:px-8 md:py-10">
      <AppPageHeader icon="book" title="Articles">
        Short, sourced explainers on migration, remittances and the economies of Central Asia. Read here and save what you want to keep.
      </AppPageHeader>

      {withPosts.length > 0 && (
        <nav aria-label="Categories" className="mt-8 flex flex-wrap gap-2">
          <Link href={`${BASE}#browse`} className="rounded-full border border-cream-300 bg-paper px-4 py-2 text-sm text-midnight hover:border-turquoise">
            All · {articles.length}
          </Link>
          {withPosts.map((c) => (
            <Link
              key={c.slug}
              href={`${BASE}?category=${c.slug}#browse`}
              className="rounded-full border border-cream-300 bg-paper px-4 py-2 text-sm text-midnight hover:border-turquoise"
            >
              {c.name} · {c.count}
            </Link>
          ))}
        </nav>
      )}

      {recent.length > 0 && (
        <section aria-labelledby="continue-h" className="mt-10">
          <h2 id="continue-h" className="font-mono text-label uppercase text-midnight">
            Continue reading
          </h2>
          <ul className="mt-4 grid gap-4 md:grid-cols-3">
            {recent.map((a) => (
              <li key={a.slug}>
                <Link
                  href={`${BASE}/${a.slug}`}
                  className="group flex h-full items-start gap-4 rounded-xl border border-cream-300 bg-paper p-5 transition hover:-translate-y-0.5 hover:border-turquoise/60"
                >
                  <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-turquoise/10 text-turquoise-ink">
                    <Glyph name="book" size={18} />
                  </span>
                  <span>
                    <span className="block font-serif text-[1.1rem] leading-snug text-midnight group-hover:text-turquoise-ink">{a.title}</span>
                    <span className="mt-1 block font-mono text-[0.68rem] uppercase tracking-[0.08em] text-ink-muted">{a.readingMinutes} min read</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="all-h" className="mt-12 rounded-2xl border border-cream-300 bg-paper p-5 md:p-8">
        <h2 id="all-h" className="sr-only">
          All articles
        </h2>
        <Suspense>
          <ArticleBrowser base={BASE} articles={cards} categories={withPosts.map((c) => ({ slug: c.slug, name: c.name, count: c.count ?? 0 }))} />
        </Suspense>
      </section>
    </div>
  );
}
