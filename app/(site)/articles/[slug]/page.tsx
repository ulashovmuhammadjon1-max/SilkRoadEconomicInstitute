import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { ArticleCard, fmtDay } from "@/components/articles/ArticleCard";
import { SaveButton } from "@/components/member/SaveButton";
import { ViewTracker } from "@/components/member/ViewTracker";
import { Mdx } from "@/components/Mdx";
import { ScrollProgress } from "@/components/motion/ScrollProgress";
import { Glyph } from "@/components/ornaments/Glyph";
import { ShareBar } from "@/components/ShareBar";
import { features } from "@/lib/features";
import { toCard } from "@/lib/server/article-cards";
import { adjacentArticles, getPost, INSTITUTIONAL_BYLINE, listPosts, relatedPosts } from "@/lib/server/posts";
import { absoluteUrl } from "@/lib/site";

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
  const [{ prev, next, index, total }, related] = await Promise.all([adjacentArticles(a.slug), relatedPosts(a, 3)]);
  const byline = a.author || INSTITUTIONAL_BYLINE;

  return (
    <article id="article">
      <ScrollProgress targetId="article" />
      {features.accounts && <ViewTracker kind="article" slug={a.slug} />}
      <header className="page grid-12 gap-y-6 pb-10 pt-10 md:pt-16">
        <nav aria-label="Breadcrumb" className="col-span-12 lg:col-span-2">
          <Link href="/articles" className="inline-flex items-center gap-2 text-ui text-ink-soft hover:text-midnight">
            <Glyph name="arrowLeft" size={18} /> All articles
          </Link>
        </nav>
        <div className="col-span-12 lg:col-span-8">
          <p className="load-fade font-mono text-label uppercase text-turquoise-ink">
            {a.category ? (
              <Link href={`/articles/category/${a.category.slug}`} className="hover:text-midnight">
                {a.category.name}
              </Link>
            ) : (
              "Article"
            )}
            {a.number && total ? ` · Article ${index} of ${total}` : ""}
          </p>
          <h1 className="load-in mt-5 font-serif text-h1 text-midnight" style={{ "--d": "80ms" } as CSSProperties}>
            {a.title}
          </h1>
          {(a.subtitle || a.summary) && (
            <p className="load-fade mt-5 max-w-measure text-lead text-ink-soft" style={{ "--d": "180ms" } as CSSProperties}>
              {a.subtitle || a.summary}
            </p>
          )}
          <div className="load-fade mt-6 flex flex-wrap items-center justify-between gap-4 border-y border-cream-300 py-4" style={{ "--d": "250ms" } as CSSProperties}>
            <p className="font-mono text-[0.7rem] uppercase tracking-[0.12em] text-ink-muted">
              <span className="text-ink">{byline}</span> · <time dateTime={a.publishedAt}>{fmtDay(a.publishedAt)}</time> · {a.readingMinutes} min read
            </p>
            {features.accounts && <SaveButton kind="article" slug={a.slug} className="text-midnight" />}
          </div>
        </div>
      </header>

      {a.coverUrl && (
        <figure className="page grid-12">
          <div className="col-span-12 lg:col-span-8 lg:col-start-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={a.coverUrl} alt={a.coverAlt} className="aspect-[16/9] w-full object-cover" />
            {a.coverAlt && <figcaption className="mt-2 text-sm text-ink-muted">{a.coverAlt}</figcaption>}
          </div>
        </figure>
      )}

      <div className="page grid-12 pt-6">
        <div className="col-span-12 lg:col-span-7 lg:col-start-3">
          <Mdx source={a.body} variant="article" />

          {a.refs.length > 0 && (
            <section aria-labelledby="refs-h" className="mt-12 border-t border-cream-300 pt-6">
              <h2 id="refs-h" className="font-mono text-label uppercase text-ink-muted">
                References
              </h2>
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-ink-soft">
                {a.refs.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            </section>
          )}

          <div className="mt-12 flex flex-wrap items-center gap-3 border-t border-cream-300 pt-8">
            <ShareBar url={absoluteUrl(`/articles/${a.slug}`)} title={a.title} />
            {features.accounts && <SaveButton kind="article" slug={a.slug} className="text-midnight" />}
          </div>
        </div>
      </div>

      {(prev || next) && (
        <nav aria-label="Previous and next article" className="page mt-16 grid gap-6 sm:grid-cols-2">
          {prev ? (
            <Link href={`/articles/${prev.slug}`} className="group border-t border-midnight pt-5">
              <span className="inline-flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-[0.12em] text-ink-muted">
                <Glyph name="arrowLeft" size={16} className="transition-transform duration-500 group-hover:-translate-x-1" /> Previous
              </span>
              <span className="mt-3 block font-serif text-h3 text-midnight group-hover:text-turquoise-ink">{prev.title}</span>
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link href={`/articles/${next.slug}`} className="group border-t border-midnight pt-5 text-right">
              <span className="inline-flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-[0.12em] text-ink-muted">
                Next <Glyph name="arrow" size={16} className="transition-transform duration-500 group-hover:translate-x-1" />
              </span>
              <span className="mt-3 block font-serif text-h3 text-midnight group-hover:text-turquoise-ink">{next.title}</span>
            </Link>
          )}
        </nav>
      )}

      {related.length > 0 && (
        <section aria-labelledby="related-h" className="mt-20 bg-cream-50 py-14">
          <div className="page">
            <h2 id="related-h" className="label">
              Related articles
            </h2>
            <ul className="mt-6 grid gap-10 md:grid-cols-3">
              {related.map((r) => (
                <li key={r.slug}>
                  <ArticleCard a={toCard(r)} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </article>
  );
}
