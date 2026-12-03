import { listBriefs } from "@/lib/server/posts";
import { atom } from "@/lib/feed";
import { absoluteUrl } from "@/lib/site";

export const dynamic = "force-static";

export const revalidate = 300;

export async function GET() {
  const briefs = await listBriefs();
  const xml = atom({
    title: "SREI Weekly Briefs",
    path: "/briefs/feed.xml",
    entries: briefs.map((b) => ({ id: absoluteUrl(`/briefs/${b.slug}`), url: absoluteUrl(`/briefs/${b.slug}`), title: b.title, updated: b.date, summary: b.summary, authors: [b.author] })),
  });
  return new Response(xml, { headers: { "Content-Type": "application/atom+xml; charset=utf-8" } });
}
