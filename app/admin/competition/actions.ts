"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { logActivity, requireAdmin } from "@/lib/server/admin-auth";
import { query } from "@/lib/server/db";
import { promoteWaitlist, setTeamStatus } from "@/lib/server/comp/registrations";

const back = (msg: string, error = false) => redirect(`/admin/competition?${error ? "error" : "msg"}=${encodeURIComponent(msg)}`);

/** Approve, wait-list or reject a team. Every call re-checks admin access on the server. */
export async function decideRegistration(f: FormData) {
  const admin = await requireAdmin();
  const id = String(f.get("team") ?? "");
  const want = String(f.get("decision") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id) || !["registered", "waitlist", "rejected"].includes(want)) back("Bad request.", true);
  const r = await setTeamStatus(id, want as "registered" | "waitlist" | "rejected");
  let promoted = 0;
  if (r.ok && want === "rejected") promoted = await promoteWaitlist();
  await logActivity(admin, `competition.team.${want}`, `team ${id}`, r.ok ? (r.status ?? "ok") : "failed");
  revalidatePath("/competition", "layout");
  revalidatePath("/admin/competition");
  back(r.message + (promoted ? ` ${promoted} team(s) moved up from the waiting list.` : ""), !r.ok);
}

/** Registration switches: open/closed and whether teams need approval. */
export async function saveRegistrationSettings(f: FormData) {
  const admin = await requireAdmin();
  const open = f.get("registration_open") === "on";
  const approval = f.get("require_approval") === "on";
  await query("update comp_settings set registration_open = $1, require_approval = $2, updated_at = now() where id = 1", [open, approval]);
  const promoted = approval ? 0 : await promoteWaitlist();
  await logActivity(admin, "competition.settings", `registration_open=${open} require_approval=${approval}`);
  revalidatePath("/competition", "layout");
  back(`Registration settings saved.${promoted ? ` ${promoted} team(s) moved up from the waiting list.` : ""}`);
}
