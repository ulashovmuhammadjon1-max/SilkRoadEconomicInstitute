import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { Mdx } from "@/components/Mdx";
import { ScrollProgress } from "@/components/motion/ScrollProgress";
import { Glyph } from "@/components/ornaments/Glyph";
import { ShareBar } from "@/components/ShareBar";
import { ARTICLE_PARTS, getAdjacentArticles, getAllArticles, getArticle } from "@/lib/content";
import { absoluteUrl } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllArticles().map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = getArticle((await params).slug);
  if (!a) return {};
  return {
    title: a.title,
    description: a.summary,
    alternates: { canonical: `/articles/${a.slug}` },
    openGraph: { type: "article", url: `/articles/${a.slug}`, title: a.title, description: a.summary },
  };
}

export default async function ArticlePage({ params }: Props) {
  const a = getArticle((await params).slug);
  if (!a) notFound();
  const part = ARTICLE_PARTS.find((p) => p.key === a.part)!;
  const { prev, next } = getAdjacentArticles(a.slug);
  const total = getAllArticles().length;

  return (
    <article id="article">
      <ScrollProgress targetId="article" />
      <header className="page grid-12 gap-y-6 pb-10 pt-10 md:pt-16">
        <nav aria-label="Breadcrumb" className="col-span-12 lg:col-span-2">
          <Link href={`/articles#part-${part.key}`} className="inline-flex items-center gap-2 text-ui text-ink-soft hover:text-midnight">
            <Glyph name="arrowLeft" size={18} /> All articles
          </Link>
        </nav>
        <div className="col-span-12 lg:col-span-8">
          <p className="load-fade font-mono text-label uppercase text-turquoise-ink">
            Part {part.no} · {part.title} · Article {a.number} of {total}
          </p>
          <h1 className="load-in mt-5 font-serif text-h1 text-midnight" style={{ "--d": "80ms" } as CSSProperties}>
            {a.title}
          </h1>
          <p className="load-fade mt-5 font-mono text-[0.7rem] uppercase tracking-[0.12em] text-ink-muted" style={{ "--d": "250ms" } as CSSProperties}>
            {Math.max(1, Math.round(a.words / 220))} min read
          </p>
        </div>
      </header>

      <div className="page grid-12 pt-6">
        <div className="col-span-12 lg:col-span-7 lg:col-start-3">
          <Mdx source={a.body} variant="article" />

          {a.sources.length > 0 && (
            <aside aria-label="Sources" className="mt-12 rounded-2xl border border-cream-300 bg-paper p-5">
              <p className="font-mono text-label uppercase text-ink-muted">Sources</p>
              <ul className="mt-2 text-ink-soft">
                {a.sources.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </aside>
          )}

          <div className="mt-12 border-t border-cream-300 pt-8">
            <ShareBar url={absoluteUrl(`/articles/${a.slug}`)} title={a.title} />
          </div>
        </div>
      </div>

      <nav aria-label="More articles" className="page mt-16 grid gap-6 sm:grid-cols-2">
        {prev ? (
          <Link href={`/articles/${prev.slug}`} className="group rounded-[24px] border border-cream-300 bg-paper p-6 transition hover:-translate-y-1 hover:shadow-lg">
            <span className="inline-flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-[0.12em] text-ink-muted">
              <Glyph name="arrowLeft" size={16} className="transition-transform duration-500 group-hover:-translate-x-1" /> Previous · {String(prev.number).padStart(2, "0")}
            </span>
            <span className="mt-3 block font-serif text-h3 text-midnight">{prev.title}</span>
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link href={`/articles/${next.slug}`} className="group rounded-[24px] bg-midnight p-6 text-right text-cream transition hover:-translate-y-1 hover:shadow-lg">
            <span className="inline-flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-[0.12em] text-turquoise-light">
              Next · {String(next.number).padStart(2, "0")} <Glyph name="arrow" size={16} className="transition-transform duration-500 group-hover:translate-x-1" />
            </span>
            <span className="mt-3 block font-serif text-h3">{next.title}</span>
          </Link>
        )}
      </nav>
    </article>
  );
}
