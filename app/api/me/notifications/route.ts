import { NextResponse } from "next/server";
import { z } from "zod";
import { features } from "@/lib/features";
import { getUser } from "@/lib/server/session";
import { listNotifications, markRead, unreadCount } from "@/lib/server/member";
import { sameOrigin } from "@/lib/server/same-origin";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "private, no-store" };

export async function GET(req: Request) {
  if (!features.accounts) return NextResponse.json({ unread: 0, items: [] }, { headers: noStore });
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "signed-out" }, { status: 401, headers: noStore });
  const summary = new URL(req.url).searchParams.get("summary") === "1";
  const unread = await unreadCount(user.id);
  const items = summary ? [] : await listNotifications(user.id, 8);
  return NextResponse.json({ unread, items }, { headers: noStore });
}

const Body = z.object({ id: z.union([z.number().int().positive(), z.literal("all")]) });

export async function POST(req: Request) {
  if (!features.accounts || !sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "signed-out" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad-request" }, { status: 400 });
  await markRead(user.id, parsed.data.id);
  return NextResponse.json({ unread: await unreadCount(user.id) }, { headers: noStore });
}
