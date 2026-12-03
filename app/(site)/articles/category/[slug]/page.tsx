import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleCard } from "@/components/articles/ArticleCard";
import { Glyph } from "@/components/ornaments/Glyph";
import { PageHeader } from "@/components/PageHeader";
import { toCard } from "@/lib/server/article-cards";
import { listCategories, listPosts } from "@/lib/server/posts";

type Props = { params: Promise<{ slug: string }> };
export const revalidate = 300;

export async function generateStaticParams() {
  return (await listCategories()).map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  const c = (await listCategories()).find((x) => x.slug === slug);
  if (!c) return {};
  return { title: `${c.name} · Articles`, description: c.description || `Articles in ${c.name}.`, alternates: { canonical: `/articles/category/${c.slug}` } };
}

export default async function CategoryPage({ params }: Props) {
  const slug = (await params).slug;
  const [categories, articles] = await Promise.all([listCategories(), listPosts("article")]);
  const c = categories.find((x) => x.slug === slug);
  if (!c) notFound();
  const items = articles.filter((a) => a.category?.slug === slug).map(toCard);
  return (
    <>
      <PageHeader eyebrow="Articles · Category" title={c.name}>
        {c.description || (items.length ? `${items.length} article${items.length === 1 ? "" : "s"} in this category.` : null)}
      </PageHeader>
      <section className="page pb-20">
        <Link href="/articles" className="inline-flex items-center gap-2 text-ui text-ink-soft hover:text-midnight">
          <Glyph name="arrowLeft" size={18} /> All articles
        </Link>
        {items.length === 0 ? (
          <div className="mt-8 bg-cream-50 p-8">
            <p className="font-serif text-h3 text-midnight">No articles in this category yet</p>
            <p className="mt-2 text-ink-soft">New articles are published regularly. In the meantime, browse the other categories.</p>
          </div>
        ) : (
          <ul className="mt-8 grid gap-x-10 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
            {items.map((a) => (
              <li key={a.slug}>
                <ArticleCard a={a} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
