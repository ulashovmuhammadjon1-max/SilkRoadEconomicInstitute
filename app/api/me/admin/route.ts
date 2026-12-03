import { NextResponse } from "next/server";
import { adminState } from "@/lib/server/admin-auth";

export const dynamic = "force-dynamic";

/** Tells the signed-in member whether to show the "Admin dashboard" menu item. Display only: /admin checks again on the server. */
export async function GET() {
  const state = await adminState().catch(() => "none" as const);
  return NextResponse.json({ admin: state !== "none", href: state === "admin" ? "/admin" : "/admin/verify" }, { headers: { "cache-control": "private, no-store" } });
}
