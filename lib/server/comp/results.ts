import "server-only";
import { query } from "../db";

export type TeamResult = {
  teamId: string;
  name: string;
  color: number;
  rounds: (number | null)[]; // average judge total per case (0–100), null if not scored
  judgesPerRound: number[];
  overall: number; // sum of case averages (0–300)
  rank: number;
};

const round1 = (n: number) => Math.round(n * 100) / 100;

/**
 * Case score = average of the judges' totals for that case.
 * Overall = sum of the three case scores. Ties share a rank (1, 1, 3…).
 */
export async function computeResults(): Promise<TeamResult[]> {
  const teams = await query<{ id: string; name: string; color: number }>("select id, name, color from comp_teams where status = 'registered' order by created_at");
  const avgs = await query<{ team_id: string; round_number: number; avg: string; n: string }>(
    "select team_id, round_number, avg(total)::numeric avg, count(*) n from comp_scores group by team_id, round_number",
  );
  const rows = teams.map((t) => {
    const rounds = [1, 2, 3].map((r) => {
      const a = avgs.find((x) => x.team_id === t.id && x.round_number === r);
      return a ? round1(Number(a.avg)) : null;
    });
    const judgesPerRound = [1, 2, 3].map((r) => Number(avgs.find((x) => x.team_id === t.id && x.round_number === r)?.n ?? 0));
    return { teamId: t.id, name: t.name, color: t.color, rounds, judgesPerRound, overall: round1(rounds.reduce<number>((s, v) => s + (v ?? 0), 0)), rank: 0 };
  });
  rows.sort((a, b) => b.overall - a.overall || a.name.localeCompare(b.name));
  rows.forEach((r, i) => (r.rank = i > 0 && r.overall === rows[i - 1].overall ? rows[i - 1].rank : i + 1));
  return rows;
}
