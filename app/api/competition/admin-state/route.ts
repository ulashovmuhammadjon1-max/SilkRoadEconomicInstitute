import { NextResponse } from "next/server";
import { getSession } from "@/lib/server/comp/core";
import { adminState } from "@/lib/server/comp/admin";

export const dynamic = "force-dynamic";

/** Live data for the organizer's control panel. Organizer only. */
export async function GET() {
  const s = await getSession();
  if (s?.kind !== "organizer") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return NextResponse.json(await adminState(), { headers: { "Cache-Control": "no-store" } });
}
