import Link from "next/link";
import type { CSSProperties } from "react";
import { featuredPosts, listBriefs, listPosts } from "@/lib/server/posts";
import { formatDate } from "@/lib/format";
import { BRIEF_TAGS } from "@/lib/tags";
import { Glyph } from "../ornaments/Glyph";
import { BriefsFilter } from "./BriefsFilter";

export async function BriefsFeature() {
  const briefs = (await listBriefs()).map((b) => ({ slug: b.slug, title: b.title, date: formatDate(b.date), summary: b.summary, tags: b.tags }));
  const articles = [...(await listPosts("article"))].sort((a, b) => (a.number ?? 1e9) - (b.number ?? 1e9));
  const lead = (await featuredPosts(1)).find((p) => p.kind === "article") ?? articles[0];
  const more = articles.filter((a) => a.slug !== lead?.slug).slice(0, 5);
  return (
    <section aria-labelledby="briefs-title" className="relative overflow-hidden bg-sand-soft py-24 lg:py-32">
      <div className="page">
        <div className="grid-12 gap-y-6">
          <p className="label col-span-12 !text-coral-ink lg:col-span-3">05 / Economic briefs</p>
          <div className="col-span-12 lg:col-span-9">
            <h2 id="briefs-title" className="max-w-[18ch] font-serif text-h1 text-midnight" data-reveal="up">
              Small observations. <em className="text-coral-ink">Bigger economic questions.</em>
            </h2>
            <p className="mt-6 max-w-2xl text-lead text-ink-soft" data-reveal="up" style={{ "--d": "120ms" } as CSSProperties}>
              Short, readable pieces that turn public economic research into clear explanations of migration, remittances and Central Asia.
            </p>
          </div>
        </div>

        <div className="mt-16 grid gap-8 lg:grid-cols-12">
          {/* Featured article */}
          {lead && (
            <Link
              href={`/articles/${lead.slug}`}
              className="group relative flex flex-col rounded-[32px] bg-midnight p-7 text-cream transition-transform duration-500 hover:-translate-y-1 lg:col-span-7 md:p-9"
              data-reveal="rise"
            >
              <p className="font-mono text-label uppercase text-gold">Featured article{lead.category ? ` · ${lead.category.name}` : ""}</p>
              <h3 className="mt-5 max-w-[22ch] font-serif text-h2 text-cream">{lead.title}</h3>
              <p className="mt-5 max-w-xl text-lg text-cream/80">{lead.summary}</p>
              <p className="mt-auto flex items-center gap-3 pt-10 font-mono text-xs uppercase tracking-[0.12em] text-cream/60">
                {lead.readingMinutes} min read
                <span className="ml-auto inline-flex items-center gap-2 text-turquoise-light">
                  Read the article <Glyph name="arrow" className="transition-transform duration-500 group-hover:translate-x-1" />
                </span>
              </p>
            </Link>
          )}

          <div className="lg:col-span-5" data-reveal="up" style={{ "--d": "150ms" } as CSSProperties}>
            {briefs.length > 0 ? (
              <>
                <p className="font-mono text-label uppercase text-ink-muted">Latest briefs</p>
                <div className="mt-5">
                  <BriefsFilter briefs={briefs} categories={[...BRIEF_TAGS]} />
                </div>
              </>
            ) : (
              <>
                <p className="font-mono text-label uppercase text-ink-muted">More to read</p>
                <ul className="mt-5 divide-y divide-ink/10 border-y border-ink/10">
                  {more.map((a) => (
                    <li key={a.slug}>
                      <Link href={`/articles/${a.slug}`} className="group flex items-baseline gap-4 py-4">
                        <span className="font-mono text-xs text-coral-ink">{a.number ? String(a.number).padStart(2, "0") : "·"}</span>
                        <span className="flex-1 font-serif text-lg leading-snug text-midnight group-hover:underline">{a.title}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <Link href={briefs.length > 0 ? "/briefs" : "/articles"} className="btn btn-primary mt-6">
              {briefs.length > 0 ? "Explore All Briefs" : `Read all ${articles.length} articles`} <Glyph name="arrow" className="arrow" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
