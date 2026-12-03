import { NextResponse } from "next/server";
import { z } from "zod";
import { features } from "@/lib/features";
import { getUser } from "@/lib/server/session";
import { recordView } from "@/lib/server/member";
import { getPost } from "@/lib/server/posts";
import { sameOrigin } from "@/lib/server/same-origin";

export const dynamic = "force-dynamic";
const Body = z.object({ kind: z.enum(["article", "paper", "brief"]), slug: z.string().regex(/^[a-z0-9][a-z0-9-]{1,120}$/) });

/** Remembers what a signed-in member opened, for "Recently viewed" on their dashboard. Visitors are not tracked. */
export async function POST(req: Request) {
  if (!features.accounts || !sameOrigin(req)) return new NextResponse(null, { status: 204 });
  const user = await getUser();
  if (!user) return new NextResponse(null, { status: 204 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !(await getPost(parsed.data.kind, parsed.data.slug))) return new NextResponse(null, { status: 204 });
  await recordView(user.id, parsed.data.kind, parsed.data.slug);
  return new NextResponse(null, { status: 204 });
}
