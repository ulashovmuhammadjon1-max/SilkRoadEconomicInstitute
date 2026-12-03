import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArticleBrowser } from "@/components/articles/ArticleBrowser";
import { ArticleCard } from "@/components/articles/ArticleCard";
import { PageHeader } from "@/components/PageHeader";
import { toCard } from "@/lib/server/article-cards";
import { listCategories, listPosts } from "@/lib/server/posts";

export const metadata: Metadata = {
  title: "Articles",
  description: "Articles from the Silk Road Economic Institute on migration, remittances, development and the economies of Central Asia.",
  alternates: { canonical: "/articles" },
  openGraph: { url: "/articles" },
};
export const revalidate = 300;

export default async function ArticlesPage() {
  const [articles, categories] = await Promise.all([listPosts("article"), listCategories()]);
  const cards = articles.map(toCard);
  const featured = articles.filter((a) => a.featured).slice(0, 2).map(toCard);
  const latest = [...cards].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.number ?? 0) - (a.number ?? 0))).filter((c) => !featured.some((f) => f.slug === c.slug)).slice(0, 3);
  const withPosts = categories.filter((c) => (c.count ?? 0) > 0);

  return (
    <>
      <PageHeader eyebrow="Research" title="Articles">
        Clear, sourced explainers on the economics of migration and on Central Asia: why people move, what remittances change, and what it all means for
        households, labour markets and policy.
      </PageHeader>

      {featured.length > 0 && (
        <section aria-labelledby="featured-h" className="page pb-14">
          <h2 id="featured-h" className="label">
            Featured
          </h2>
          <ul className="mt-5 grid gap-10 md:grid-cols-2">
            {featured.map((a) => (
              <li key={a.slug}>
                <ArticleCard a={a} large />
              </li>
            ))}
          </ul>
        </section>
      )}

      {latest.length > 0 && (
        <section aria-labelledby="latest-h" className="bg-cream-50 py-14">
          <div className="page">
            <h2 id="latest-h" className="label">
              Latest
            </h2>
            <ul className="mt-5 grid gap-10 md:grid-cols-3">
              {latest.map((a) => (
                <li key={a.slug}>
                  <ArticleCard a={a} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section aria-labelledby="cats-h" className="page py-14">
        <h2 id="cats-h" className="label">
          Categories
        </h2>
        <ul className="mt-5 grid border-t border-cream-300 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => (
            <li key={c.slug} className="border-b border-cream-300 py-4 sm:pr-6">
              {(c.count ?? 0) > 0 ? (
                <Link href={`/articles/category/${c.slug}`} className="flex items-baseline justify-between gap-4 font-serif text-[1.25rem] text-midnight hover:text-turquoise-ink">
                  {c.name}
                  <span className="font-mono text-sm text-ink-muted">{c.count}</span>
                </Link>
              ) : (
                <p className="flex items-baseline justify-between gap-4 font-serif text-[1.25rem] text-ink-muted">
                  {c.name}
                  <span className="font-mono text-xs uppercase tracking-[0.08em]">No articles yet</span>
                </p>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="all-h" className="page pb-20">
        <h2 id="all-h" className="font-serif text-h2 text-midnight">
          All articles
        </h2>
        <div className="mt-6">
          <Suspense>
            <ArticleBrowser articles={cards} categories={withPosts.map((c) => ({ slug: c.slug, name: c.name, count: c.count ?? 0 }))} />
          </Suspense>
        </div>
      </section>
    </>
  );
}
