import { listBriefs } from "@/lib/server/posts";
const getBrief = async (slug: string) => (await listBriefs()).find((b) => b.slug === slug);
import { formatDate } from "@/lib/format";
import { ogImage, ogSize } from "@/lib/og";

export const alt = "SREI Brief";
export const size = ogSize;
export const contentType = "image/png";

export async function generateStaticParams() {
  return (await listBriefs()).map((b) => ({ slug: b.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const brief = await getBrief((await params).slug);
  return ogImage({
    eyebrow: `SREI Brief${brief?.tags[0] ? ` · ${brief.tags[0]}` : ""}`,
    title: brief?.title ?? "Brief",
    footer: brief ? formatDate(brief.date) : undefined,
  });
}
