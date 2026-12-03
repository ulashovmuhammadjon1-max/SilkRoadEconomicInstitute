import { NextResponse } from "next/server";
import { z } from "zod";
import { features } from "@/lib/features";
import { getUser } from "@/lib/server/session";
import { isSaved, setSaved } from "@/lib/server/member";
import { getPost } from "@/lib/server/posts";
import { sameOrigin } from "@/lib/server/same-origin";

export const dynamic = "force-dynamic";
const Kind = z.enum(["article", "paper", "brief"]);
const Slug = z.string().regex(/^[a-z0-9][a-z0-9-]{1,120}$/);

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const k = Kind.safeParse(sp.get("kind"));
  const s = Slug.safeParse(sp.get("slug"));
  if (!features.accounts || !k.success || !s.success) return NextResponse.json({ signedIn: false, saved: false });
  const user = await getUser();
  if (!user) return NextResponse.json({ signedIn: false, saved: false }, { headers: { "Cache-Control": "private, no-store" } });
  return NextResponse.json({ signedIn: true, saved: await isSaved(user.id, k.data, s.data) }, { headers: { "Cache-Control": "private, no-store" } });
}

const Body = z.object({ kind: Kind, slug: Slug, saved: z.boolean() });

export async function POST(req: Request) {
  if (!features.accounts || !sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "signed-out" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad-request" }, { status: 400 });
  const { kind, slug, saved } = parsed.data;
  if (saved && !(await getPost(kind, slug))) return NextResponse.json({ error: "not-found" }, { status: 404 });
  await setSaved(user.id, kind, slug, saved);
  return NextResponse.json({ saved });
}
