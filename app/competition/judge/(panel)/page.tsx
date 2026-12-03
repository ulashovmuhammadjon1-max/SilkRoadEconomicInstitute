import type { Metadata } from "next";
import Link from "next/link";
import { teamColor } from "@/lib/comp/ui";
import { query } from "@/lib/server/db";
import { getRounds, getSettings, requireJudge } from "@/lib/server/comp/core";
import { getCriteria, totalMax } from "@/lib/server/comp/criteria";

export const metadata: Metadata = { title: "Judging", robots: { index: false } };

export default async function JudgeHome() {
  const s = await requireJudge();
  const settings = await getSettings();
  const rounds = await getRounds(settings);
  const teams = await query<{ id: string; name: string; color: number }>("select id, name, color from comp_teams where status = 'registered' order by created_at");
  const subs = await query<{ team_id: string; round_number: number; presentation_done: boolean }>("select team_id, round_number, presentation_done from comp_submissions");
  const maxTotal = totalMax(await getCriteria());
  const mine = await query<{ team_id: string; round_number: number; total: number }>("select team_id, round_number, total from comp_scores where judge_id = $1", [s.judgeId]);
  const myTotals = teams.map((t) => ({ t, sum: mine.filter((m) => m.team_id === t.id).reduce((a, b) => a + b.total, 0), n: mine.filter((m) => m.team_id === t.id).length }));
  return (
    <div className="space-y-6">
      {settings.results_finalized && <p role="status" className="rounded-2xl bg-pop-yellow p-4 font-semibold">Results are finalized. Scores are read-only.</p>}
      <section className="pop-card overflow-hidden p-0" aria-labelledby="board">
        <div className="p-6 pb-3">
          <h2 id="board" className="text-xl font-black">Teams × cases</h2>
          <p className="text-sm text-pop-muted">Open a cell to read the submission and score it. Your scores are independent of other judges&rsquo;.</p>
        </div>
        {teams.length === 0 ? (
          <p className="px-6 pb-6 text-pop-muted">No teams have registered yet.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Scrollable table">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-pop-cream text-xs uppercase tracking-[0.1em] text-pop-muted">
                <tr>
                  <th scope="col" className="px-6 py-3">Team</th>
                  {rounds.map((r) => <th key={r.round} scope="col" className="px-3 py-3">Case 0{r.round}</th>)}
                  <th scope="col" className="px-3 py-3 text-right">My total</th>
                </tr>
              </thead>
              <tbody>
                {myTotals.map(({ t, sum, n }) => (
                  <tr key={t.id} className="border-t border-pop-line">
                    <th scope="row" className="px-6 py-3 font-bold">
                      <span className="mr-2 inline-block h-3 w-3 rounded-full align-middle" style={{ background: teamColor(t.color) }} aria-hidden="true" />
                      {t.name}
                    </th>
                    {rounds.map((r) => {
                      const sub = subs.find((x) => x.team_id === t.id && x.round_number === r.round);
                      const sc = mine.find((x) => x.team_id === t.id && x.round_number === r.round);
                      return (
                        <td key={r.round} className="px-3 py-2">
                          <Link href={`/competition/judge/${t.id}/${r.round}`} className={`block rounded-xl px-3 py-2 transition hover:-translate-y-0.5 ${sc ? "bg-pop-teal/20" : sub ? "bg-pop-yellow/40" : "bg-pop-cream"}`}>
                            <span className="block font-bold">{sc ? `${sc.total} / ${maxTotal}` : sub ? "Score now" : "Open"}</span>
                            <span className="text-xs text-pop-muted">{sub ? (sub.presentation_done ? "Submitted · presented" : "Submitted") : "No submission yet"}</span>
                          </Link>
                        </td>
                      );
                    })}
                    <td className="px-3 py-3 text-right font-black tabular-nums">{n ? `${sum} / ${n * 100}` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
