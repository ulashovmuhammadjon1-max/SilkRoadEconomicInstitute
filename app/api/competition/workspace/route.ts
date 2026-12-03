import { NextResponse, type NextRequest } from "next/server";
import { WORKSPACE_FIELDS } from "@/lib/comp/ui";
import { query } from "@/lib/server/db";
import { getRounds, getSession, getSettings, teamHasAccess, workspaceEditable } from "@/lib/server/comp/core";

export const dynamic = "force-dynamic";
const KEYS = new Set<string>(WORKSPACE_FIELDS.map((f) => f.key));
const noStore = { "Cache-Control": "no-store" };

async function context(round: number) {
  const s = await getSession();
  if (!s || s.kind !== "member") return { error: NextResponse.json({ error: "Not signed in to a team." }, { status: 401 }) };
  const settings = await getSettings();
  if (!(await teamHasAccess(s.teamId, settings))) return { error: NextResponse.json({ error: "Enter the competition code first." }, { status: 403 }) };
  const r = (await getRounds(settings)).find((x) => x.round === round);
  if (!r || r.stage === "locked" || r.stage === "unlocked") return { error: NextResponse.json({ error: "This case isn't open." }, { status: 403 }) };
  return { s, settings, r };
}

/** The team's shared workspace for one case (only that team's own row). */
export async function GET(req: NextRequest) {
  const round = Number(req.nextUrl.searchParams.get("round"));
  const c = await context(round);
  if ("error" in c) return c.error;
  const row = (await query<{ fields: Record<string, string>; field_updated: Record<string, { at: string; by: string }> }>(
    "select fields, field_updated from comp_workspaces where team_id = $1 and round_number = $2",
    [c.s.teamId, round],
  ))[0];
  return NextResponse.json({ fields: row?.fields ?? {}, updated: row?.field_updated ?? {}, editable: workspaceEditable(c.r, c.settings) }, { headers: noStore });
}

/** Save one field (autosave). Last write wins per field; the server decides if editing is still allowed. */
export async function PATCH(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { round?: number; field?: string; value?: string } | null;
  if (!body || typeof body.value !== "string" || !KEYS.has(String(body.field))) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  if (body.value.length > 6000) return NextResponse.json({ error: "That section is too long (6,000 characters max)." }, { status: 413 });
  const round = Number(body.round);
  const c = await context(round);
  if ("error" in c) return c.error;
  if (!workspaceEditable(c.r, c.settings)) return NextResponse.json({ error: "Editing is closed for this case." }, { status: 409 });
  const at = new Date().toISOString();
  await query(
    `insert into comp_workspaces (team_id, round_number, fields, field_updated) values ($1, $2, jsonb_build_object($3::text, $4::text), jsonb_build_object($3::text, jsonb_build_object('at', $5::text, 'by', $6::text)))
     on conflict (team_id, round_number) do update set
       fields = comp_workspaces.fields || jsonb_build_object($3::text, $4::text),
       field_updated = comp_workspaces.field_updated || jsonb_build_object($3::text, jsonb_build_object('at', $5::text, 'by', $6::text)),
       updated_at = now()`,
    [c.s.teamId, round, body.field, body.value, at, c.s.name],
  );
  return NextResponse.json({ ok: true, at }, { headers: noStore });
}
