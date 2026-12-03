import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { features } from "@/lib/features";
import { listSaved } from "@/lib/server/member";
import { KIND_LABEL, listAllPublic, postUrl } from "@/lib/server/posts";
import { requireUser } from "@/lib/server/session";
import { removeSaved } from "./actions";

export const metadata: Metadata = { title: "Saved", robots: { index: false } };
export const dynamic = "force-dynamic";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "article", label: "Articles" },
  { key: "paper", label: "Working papers" },
  { key: "brief", label: "Briefs" },
] as const;

export default async function SavedPage({ searchParams }: { searchParams: Promise<{ type?: string; sort?: string }> }) {
  if (!features.accounts) notFound();
  const user = await requireUser("/saved");
  const sp = await searchParams;
  const type = FILTERS.some((f) => f.key === sp.type) ? sp.type! : "all";
  const oldest = sp.sort === "oldest";
  const [saved, all] = await Promise.all([listSaved(user.id), listAllPublic()]);
  let rows = saved
    .map((s) => ({ s, p: all.find((p) => p.kind === s.kind && p.slug === s.slug) }))
    .filter((r): r is { s: (typeof saved)[number]; p: NonNullable<(typeof r)["p"]> } => Boolean(r.p))
    .filter((r) => type === "all" || r.p.kind === type);
  if (oldest) rows = rows.reverse();
  const q = (o: Record<string, string>) => `/saved?${new URLSearchParams({ ...(type !== "all" ? { type } : {}), ...(oldest ? { sort: "oldest" } : {}), ...o })}`;

  return (
    <section className="page py-14 md:py-20">
      <p className="label">
        <Link href="/dashboard" className="hover:text-midnight">
          Dashboard
        </Link>{" "}
        / Saved
      </p>
      <h1 className="mt-3 font-serif text-h1 text-midnight">Your library</h1>
      <p className="mt-3 max-w-2xl text-ink-soft">Articles, working papers and briefs you saved. Only you can see this list.</p>
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-b border-cream-300 pb-4">
        <nav aria-label="Filter saved items" className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <Link
              key={f.key}
              href={q({ type: f.key === "all" ? "" : f.key })}
              aria-current={type === f.key ? "page" : undefined}
              className={`border px-3 py-1.5 text-sm ${type === f.key ? "border-midnight bg-midnight text-cream" : "border-cream-400 text-ink-soft hover:border-midnight"}`}
            >
              {f.label}
            </Link>
          ))}
        </nav>
        <p className="text-sm text-ink-soft">
          Sort:{" "}
          <Link href={q({ sort: "" })} aria-current={!oldest ? "true" : undefined} className={!oldest ? "font-medium text-midnight" : "link"}>
            Newest saved
          </Link>{" "}
          ·{" "}
          <Link href={q({ sort: "oldest" })} aria-current={oldest ? "true" : undefined} className={oldest ? "font-medium text-midnight" : "link"}>
            Oldest saved
          </Link>
        </p>
      </div>
      {rows.length === 0 ? (
        <div className="mt-10 bg-cream-50 p-8">
          <p className="font-serif text-h3 text-midnight">{saved.length === 0 ? "Nothing saved yet" : "Nothing saved in this section"}</p>
          <p className="mt-2 max-w-xl text-ink-soft">Use the Save button on an article, working paper or brief to keep it here for later.</p>
          <Link href="/articles" className="btn btn-primary mt-5 min-h-11">
            Browse articles
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-cream-300">
          {rows.map(({ s, p }) => (
            <li key={`${p.kind}:${p.slug}`} className="flex flex-wrap items-start justify-between gap-4 py-6">
              <div className="min-w-0 max-w-3xl">
                <p className="font-mono text-[0.7rem] uppercase tracking-[0.1em] text-ink-muted">
                  {KIND_LABEL[p.kind]}
                  {p.category ? ` · ${p.category.name}` : ""} · Saved {new Date(s.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}
                </p>
                <Link href={postUrl(p)} className="mt-1 block font-serif text-[1.35rem] leading-snug text-midnight hover:text-turquoise-ink">
                  {p.title}
                </Link>
                {p.summary && <p className="mt-2 line-clamp-2 text-ink-soft">{p.summary}</p>}
              </div>
              <form action={removeSaved}>
                <input type="hidden" name="kind" value={p.kind} />
                <input type="hidden" name="slug" value={p.slug} />
                <button type="submit" className="text-sm text-ink-soft underline underline-offset-4 hover:text-rust">
                  Remove<span className="sr-only"> {p.title}</span>
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
