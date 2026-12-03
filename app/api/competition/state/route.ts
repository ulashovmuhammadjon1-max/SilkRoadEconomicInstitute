import { NextResponse } from "next/server";
import { compEnabled, getRounds, getSession, getSettings } from "@/lib/server/comp/core";
import { announcements, publicSettings, teamLiveState } from "@/lib/server/comp/live";

export const dynamic = "force-dynamic";

/** Live competition state, polled every ~2s by open pages. Scoped to the caller's session. */
export async function GET() {
  if (!compEnabled()) return NextResponse.json({ error: "disabled" }, { status: 404 });
  const s = await getSession();
  const headers = { "Cache-Control": "no-store" };
  if (s?.kind === "member") return NextResponse.json(await teamLiveState(s.teamId), { headers });
  const settings = await getSettings();
  const base = { serverNow: Date.now(), competition: publicSettings(settings), rounds: await getRounds(settings), announcements: await announcements() };
  return NextResponse.json(base, { headers });
}
