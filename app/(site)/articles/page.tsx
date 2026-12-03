import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Glyph } from "@/components/ornaments/Glyph";
import { PageHeader } from "@/components/PageHeader";
import { ARTICLE_PARTS, getAllArticles } from "@/lib/content";

export const metadata: Metadata = {
  title: "Articles",
  description: "Twenty short articles on why people migrate, what remittances do, and how labour migration shapes Central Asia.",
  alternates: { canonical: "/articles" },
  openGraph: { url: "/articles" },
};

const minutes = (words: number) => Math.max(1, Math.round(words / 220));

export default function ArticlesPage() {
  const all = getAllArticles();
  return (
    <>
      <PageHeader eyebrow="Articles" title="Understanding migration, one question at a time">
        {all.length} short articles for students: why people leave, what remittances change, and what migration means for Central Asia. Choose any
        article to read it in full.
      </PageHeader>

      {/* Jump links */}
      <nav aria-label="Parts" className="page mt-4 flex flex-wrap gap-2">
        {ARTICLE_PARTS.map((p) => (
          <a key={p.key} href={`#part-${p.key}`} className="inline-flex min-h-10 items-center rounded-full border border-ink/15 px-4 font-mono text-[0.7rem] uppercase tracking-[0.12em] text-ink hover:border-midnight">
            Part {p.no} · {p.title}
          </a>
        ))}
      </nav>

      {ARTICLE_PARTS.map((part) => {
        const items = all.filter((a) => a.part === part.key);
        if (items.length === 0) return null;
        const dark = part.key === "central-asia";
        return (
          <section
            key={part.key}
            id={`part-${part.key}`}
            aria-labelledby={`h-${part.key}`}
            className={`mt-16 py-16 lg:py-24 ${dark ? "on-dark bg-midnight text-cream" : ""}`}
          >
            <div className="page">
              <div className="grid-12 gap-y-4">
                <p className={`col-span-12 font-mono text-label uppercase lg:col-span-3 ${dark ? "text-turquoise-light" : "text-turquoise-ink"}`}>Part {part.no}</p>
                <div className="col-span-12 lg:col-span-9">
                  <h2 id={`h-${part.key}`} className={`font-serif text-h1 ${dark ? "text-cream" : "text-midnight"}`} data-reveal="up">
                    {part.title}
                  </h2>
                  <p className={`mt-4 max-w-2xl text-lead ${dark ? "text-cream/75" : "text-ink-soft"}`}>{part.intro}</p>
                </div>
              </div>
              <ol className="mt-12 grid gap-5 md:grid-cols-2">
                {items.map((a, i) => (
                  <li key={a.slug} data-reveal="up" style={{ "--d": `${(i % 2) * 90}ms` } as CSSProperties}>
                    <Link
                      href={`/articles/${a.slug}`}
                      className={`group flex h-full flex-col rounded-[24px] border p-6 transition-[transform,background-color,border-color,box-shadow] duration-500 ease-out hover:-translate-y-1 md:p-7 ${
                        dark
                          ? "border-white/10 bg-white/[0.03] hover:border-turquoise/50 hover:bg-white/[0.06]"
                          : "border-cream-300 bg-paper hover:border-transparent hover:shadow-[0_24px_50px_-28px_rgba(16,27,51,0.35)]"
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-4">
                        <span className={`font-serif text-[2.6rem] leading-none ${dark ? "text-turquoise-light" : "text-turquoise-ink"}`}>{String(a.number).padStart(2, "0")}</span>
                        <span className={`font-mono text-[0.65rem] uppercase tracking-[0.14em] ${dark ? "text-cream/55" : "text-ink-muted"}`}>{minutes(a.words)} min read</span>
                      </div>
                      <h3 className={`mt-5 font-serif text-h3 ${dark ? "text-cream" : "text-midnight"}`}>{a.title}</h3>
                      <p className={`mt-3 flex-1 ${dark ? "text-cream/70" : "text-ink-soft"}`}>{a.summary}</p>
                      <span className={`mt-6 inline-flex items-center gap-2 text-sm font-medium ${dark ? "text-turquoise-light" : "text-turquoise-ink"}`}>
                        Read the article <Glyph name="arrow" size={16} className="transition-transform duration-500 group-hover:translate-x-1" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        );
      })}
    </>
  );
}
