import "server-only";
import { query } from "../db";
import { getRounds, getSettings } from "./core";
import { announcements, publicSettings } from "./live";

export async function adminState() {
  const settings = await getSettings();
  const teams = await query<{ id: string; name: string; color: number; access: boolean; members: number }>(
    `select t.id, t.name, t.color, t.access_granted_at is not null access, (select count(*)::int from comp_members m where m.team_id = t.id) members
       from comp_teams t where t.status = 'registered' order by t.created_at`,
  );
  const subs = await query<{ team_id: string; round_number: number; presentation_done: boolean; submitted_at: string }>(
    "select team_id, round_number, presentation_done, submitted_at from comp_submissions",
  );
  return {
    serverNow: Date.now(),
    settings: { ...publicSettings(settings), hasCode: settings.has_code, maxTeams: settings.max_teams, presentationMinutes: settings.presentation_minutes, resultsFinalized: settings.results_finalized },
    rounds: await getRounds(settings),
    teams: teams.map((t) => ({ ...t, subs: subs.filter((x) => x.team_id === t.id).map((x) => ({ round: x.round_number, presented: x.presentation_done, at: x.submitted_at })) })),
    announcements: await announcements(20),
  };
}
export type AdminState = Awaited<ReturnType<typeof adminState>>;
