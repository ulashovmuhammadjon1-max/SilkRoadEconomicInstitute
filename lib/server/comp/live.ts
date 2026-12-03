import "server-only";
import { query } from "../db";
import { getRounds, getSettings, teamHasAccess, type RoundView, type Settings } from "./core";

export type CaseStatus = "locked" | "upcoming" | "active" | "submitted" | "completed";

export function caseStatus(r: RoundView, all: RoundView[], submitted: boolean): CaseStatus {
  if (r.stage === "completed") return "completed";
  if (r.stage === "discussion" || r.stage === "presentation") return submitted ? "submitted" : "active";
  if (r.stage === "unlocked") return "upcoming";
  const prev = all.find((x) => x.round === r.round - 1);
  return r.round === 1 || prev?.stage === "completed" ? "upcoming" : "locked";
}

export type Announcement = { id: number; title: string; body: string; created_at: string };

export async function announcements(limit = 8) {
  return query<Announcement>("select id, title, body, created_at from comp_announcements order by created_at desc limit $1", [limit]);
}

/** Everything a team's screens need, scoped to that team only. */
export async function teamLiveState(teamId: string) {
  const settings = await getSettings();
  const rounds = await getRounds(settings);
  const subs = await query<{ round_number: number; submitted_at: string; presentation_done: boolean }>(
    "select round_number, submitted_at, presentation_done from comp_submissions where team_id = $1",
    [teamId],
  );
  const access = await teamHasAccess(teamId, settings);
  return {
    serverNow: Date.now(),
    competition: publicSettings(settings),
    access,
    rounds: rounds.map((r) => {
      const sub = subs.find((x) => x.round_number === r.round);
      return { ...r, status: caseStatus(r, rounds, Boolean(sub)), submittedAt: sub?.submitted_at ?? null, presented: sub?.presentation_done ?? false };
    }),
    completedCases: rounds.filter((r) => r.stage === "completed").length,
    announcements: await announcements(),
  };
}
export type TeamLiveState = Awaited<ReturnType<typeof teamLiveState>>;

export function publicSettings(s: Settings) {
  return {
    name: s.name,
    eventDate: s.event_date,
    status: s.status,
    codeRequired: s.code_required,
    codeActive: s.code_active,
    resultsPublished: s.results_published,
    discussionSeconds: s.discussion_seconds,
    lockAtTimeUp: s.lock_workspace_at_time_up,
  };
}
