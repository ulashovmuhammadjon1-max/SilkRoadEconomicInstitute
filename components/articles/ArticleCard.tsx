import Link from "next/link";

export type CardPost = {
  slug: string;
  title: string;
  summary: string;
  byline: string;
  date: string; // ISO
  category: { slug: string; name: string } | null;
  minutes: number;
  coverUrl: string;
  coverAlt: string;
  number: number | null;
};

export const fmtDay = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Editorial article card: category, title, summary, byline, date and reading time. */
export function ArticleCard({ a, large = false, headingLevel = 3, base = "/articles" }: { a: CardPost; large?: boolean; headingLevel?: 2 | 3; base?: string }) {
  const catHref = (slug: string) => (base === "/articles" ? `/articles/category/${slug}` : `${base}?category=${slug}#browse`);
  const H = headingLevel === 2 ? "h2" : "h3";
  return (
    <article className="group relative flex h-full flex-col border-t border-midnight pt-5">
      {a.coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={a.coverUrl} alt={a.coverAlt} loading="lazy" className={`mb-5 w-full object-cover ${large ? "aspect-[16/9]" : "aspect-[3/2]"}`} />
      ) : null}
      <p className="font-mono text-[0.7rem] uppercase tracking-[0.1em] text-turquoise-ink">
        {a.category ? (
          <Link href={catHref(a.category.slug)} className="relative z-10 hover:text-midnight">
            {a.category.name}
          </Link>
        ) : (
          "Article"
        )}
        {a.number ? <span className="text-ink-muted"> · No. {String(a.number).padStart(2, "0")}</span> : null}
      </p>
      <H className={`mt-3 font-serif text-midnight ${large ? "text-h2" : "text-h3"}`}>
        <Link href={`${base}/${a.slug}`} className="after:absolute after:inset-0 group-hover:text-turquoise-ink">
          {a.title}
        </Link>
      </H>
      <p className={`mt-3 text-ink-soft ${large ? "text-lead" : "line-clamp-3"}`}>{a.summary}</p>
      <p className="mt-auto pt-5 font-mono text-[0.68rem] uppercase tracking-[0.1em] text-ink-muted">
        {a.byline} · <time dateTime={a.date}>{fmtDay(a.date)}</time> · {a.minutes} min read
      </p>
    </article>
  );
}
