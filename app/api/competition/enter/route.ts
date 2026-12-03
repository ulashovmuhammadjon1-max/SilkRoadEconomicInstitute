import { NextResponse, type NextRequest } from "next/server";
import { compEnabled, startSession } from "@/lib/server/comp/core";
import { getMyTeamForUser } from "@/lib/server/comp/membership";
import { getUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

/**
 * Opens the team dashboard for a signed-in SREI account that is linked to a
 * registered team: starts the competition session for that member, server-side.
 */
export async function GET(req: NextRequest) {
  const to = (p: string) => NextResponse.redirect(new URL(p, req.url));
  if (!compEnabled()) return to("/competition");
  const user = await getUser();
  if (!user) return to("/signin?next=/competition/team");
  const mine = await getMyTeamForUser(user.id);
  if (!mine) return to("/competition/register");
  if (mine.status === "registered") await startSession({ kind: "member", memberId: mine.memberId });
  return to(mine.status === "registered" ? "/competition/team?entered=1" : "/competition/team");
}
