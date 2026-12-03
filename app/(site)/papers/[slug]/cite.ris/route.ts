import { asPaper, getPost, listPapers } from "@/lib/server/posts";
import { citeRis } from "@/lib/cite";

export const dynamic = "force-static";
export const revalidate = 300;
async function getPaper(slug: string) {
  const p = await getPost("paper", slug);
  return p ? asPaper(p) : undefined;
}
export async function generateStaticParams() {
  return (await listPapers()).map((p) => ({ slug: p.slug }));
}
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const paper = await getPaper((await params).slug);
  if (!paper) return new Response("Not found", { status: 404 });
  return new Response(citeRis(paper), {
    headers: { "Content-Type": "application/x-research-info-systems; charset=utf-8", "Content-Disposition": `attachment; filename="srei-wp-${paper.paperNumber}.ris"` },
  });
}
