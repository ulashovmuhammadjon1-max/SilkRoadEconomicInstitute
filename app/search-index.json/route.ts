import { databaseUrl, query } from "@/lib/server/db";
import { getCurrentEdition, listPastEditions } from "@/lib/server/forum";
import { INSTITUTIONAL_BYLINE, listPosts } from "@/lib/server/posts";

export const revalidate = 300;

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Search index for the site search dialog: published research plus public event information. */
export async function GET() {
  const [articles, papers, briefs, current, past] = await Promise.all([
    listPosts("article"),
    listPosts("paper"),
    listPosts("brief"),
    getCurrentEdition(),
    listPastEditions(),
  ]);
  const docs = [
    ...articles.map((a) => ({
      id: `a-${a.slug}`,
      kind: "Article",
      url: `/articles/${a.slug}`,
      title: a.title,
      meta: [a.category?.name, a.author || INSTITUTIONAL_BYLINE, day(a.publishedAt)].filter(Boolean).join(" · "),
      text: `${a.summary} ${a.subtitle} ${a.author} ${a.category?.name ?? ""} ${a.tags.join(" ")} ${a.body.slice(0, 1500)}`,
    })),
    ...papers.map((p) => ({
      id: `p-${p.slug}`,
      kind: "Working Paper",
      url: `/papers/${p.slug}`,
      title: p.title,
      meta: `No. ${p.number ?? ""} · ${p.author}`,
      text: `${p.summary} ${p.tags.join(" ")} ${p.author}`,
    })),
    ...briefs.map((b) => ({
      id: `b-${b.slug}`,
      kind: "Weekly Brief",
      url: `/briefs/${b.slug}`,
      title: b.title,
      meta: `${day(b.publishedAt)} · ${b.author || INSTITUTIONAL_BYLINE}`,
      text: `${b.summary} ${b.tags.join(" ")} ${b.author}`,
    })),
    ...[current, ...past].filter(Boolean).map((e) => ({
      id: `f-${e.slug}`,
      kind: "Research Forum",
      url: e.isCurrent ? "/forum" : `/forum/editions/${e.slug}`,
      title: e.name,
      meta: [e.season, e.datesText].filter(Boolean).join(" · "),
      text: `${e.theme} ${e.intro} ${e.eligibility} ${e.format} ${e.themes.join(" ")} research forum submission abstract`,
    })),
  ];
  if (databaseUrl()) {
    const [comp] = await query<{ name: string; event_date: string }>("select name, event_date from comp_settings where id = 1").catch(() => []);
    if (comp) {
      docs.push({
        id: "c-competition",
        kind: "Case Competition",
        url: "/competition",
        title: comp.name,
        meta: comp.event_date.startsWith("[") ? "Teams of three" : `${comp.event_date} · Teams of three`,
        text: "economics case competition teams three cases policy judges registration certificates students",
      });
    }
  }
  return Response.json(docs);
}
