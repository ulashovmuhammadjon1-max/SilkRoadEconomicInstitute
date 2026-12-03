import { NextResponse } from "next/server";
import { query } from "@/lib/server/db";
import { compEnabled, getSession } from "@/lib/server/comp/core";

export const dynamic = "force-dynamic";

/** Serves uploaded images. Signatures (is_public = false) are for the organizer only. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!compEnabled()) return new NextResponse(null, { status: 404 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new NextResponse(null, { status: 404 });
  const img = (await query<{ mime: string; data: Buffer; is_public: boolean }>("select mime, data, is_public from comp_images where id = $1", [id]))[0];
  if (!img) return new NextResponse(null, { status: 404 });
  if (!img.is_public && (await getSession())?.kind !== "organizer") return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(img.data), {
    headers: { "Content-Type": img.mime, "Cache-Control": img.is_public ? "public, max-age=300" : "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}
