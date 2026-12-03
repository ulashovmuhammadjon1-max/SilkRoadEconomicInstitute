import { asPaper, getPost, listPapers } from "@/lib/server/posts";
async function getPaper(slug: string) {
  const p = await getPost("paper", slug);
  return p ? asPaper(p) : undefined;
}

import { ogImage, ogSize } from "@/lib/og";

export const alt = "SREI Working Paper";
export const size = ogSize;
export const contentType = "image/png";

export async function generateStaticParams() {
  return (await listPapers()).map((p) => ({ slug: p.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const paper = await getPaper((await params).slug);
  return ogImage({
    eyebrow: `SREI Working Paper No. ${paper?.paperNumber ?? ""}`,
    title: paper?.title ?? "Working Paper",
    footer: paper?.authors.join(", "),
  });
}
