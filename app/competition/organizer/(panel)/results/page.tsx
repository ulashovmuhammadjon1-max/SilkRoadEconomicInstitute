import type { Metadata } from "next";
import { CertificateControls, ResultsControls } from "@/components/comp/org/ResultsControls";
import { AWARD_LABEL, teamColor } from "@/lib/comp/ui";
import { query } from "@/lib/server/db";
import { getSettings } from "@/lib/server/comp/core";
import { computeResults } from "@/lib/server/comp/results";

export const metadata: Metadata = { title: "Organizer · Results", robots: { index: false } };

export default async function ResultsAdmin() {
  const s = await getSettings();
  const res = await computeResults();
  const judges = await query<{ id: string; name: string }>("select id, name from comp_judges where active order by username = 'organizer' desc, created_at");
  const scores = await query<{ judge_id: string; team_id: string; round_number: number; total: number }>("select judge_id, team_id, round_number, total from comp_scores");
  const certs = await query<{ id: string; member_id: string; award: keyof typeof AWARD_LABEL; number: string; full_name: string; team: string }>(
    "select c.id, c.member_id, c.award, c.number, m.full_name, t.name team from comp_certificates c join comp_members m on m.id = c.member_id join comp_teams t on t.id = m.team_id order by c.award, t.name, m.position",
  );
  const sigs = Number((await query<{ n: string }>("select count(*) n from comp_people where kind = 'founder' and signature_id is not null"))[0].n);

  return (
    <div className="space-y-6">
      <section className="pop-card overflow-hidden p-0" aria-labelledby="scores-h">
        <div className="flex flex-wrap items-center justify-between gap-3 p-6">
          <div>
            <h2 id="scores-h" className="text-xl font-black">Scores</h2>
            <p className="text-sm text-pop-muted">Case score = average of judges&rsquo; totals (out of 100). Overall = sum of the three case scores (out of 300).</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="pop-chip bg-pop-cream text-pop-ink">{s.results_published ? "Public" : s.results_finalized ? "Finalized" : "Scoring open"}</span>
            <ResultsControls finalized={s.results_finalized} published={s.results_published} />
          </div>
        </div>
        {res.length === 0 ? (
          <p className="px-6 pb-6 text-pop-muted">No teams yet.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Scrollable table">
            <table className="w-full min-w-[720px] text-left text-sm">
              <caption className="sr-only">Scores by team, case and judge</caption>
              <thead className="bg-pop-cream text-xs uppercase tracking-[0.1em] text-pop-muted">
                <tr>
                  <th scope="col" className="px-6 py-3">Rank</th>
                  <th scope="col" className="px-3 py-3">Team</th>
                  {[1, 2, 3].map((r) => (
                    <th key={r} scope="col" className="px-3 py-3">Case 0{r}</th>
                  ))}
                  <th scope="col" className="px-3 py-3 text-right">Overall</th>
                </tr>
              </thead>
              <tbody>
                {res.map((t) => (
                  <tr key={t.teamId} className="border-t border-pop-line align-top">
                    <td className="px-6 py-3 text-lg font-black tabular-nums">{t.rank}</td>
                    <th scope="row" className="px-3 py-3 font-bold">
                      <span className="mr-2 inline-block h-3 w-3 rounded-full align-middle" style={{ background: teamColor(t.color) }} aria-hidden="true" />
                      {t.name}
                    </th>
                    {[1, 2, 3].map((r) => (
                      <td key={r} className="px-3 py-3">
                        <span className="block text-base font-black tabular-nums">{t.rounds[r - 1] ?? "—"}</span>
                        <span className="block text-xs text-pop-muted">
                          {judges
                            .map((j) => {
                              const sc = scores.find((x) => x.judge_id === j.id && x.team_id === t.teamId && x.round_number === r);
                              return sc ? `${j.name.split(" ")[0]} ${sc.total}` : null;
                            })
                            .filter(Boolean)
                            .join(" · ") || "no scores"}
                        </span>
                      </td>
                    ))}
                    <td className="px-3 py-3 text-right text-lg font-black tabular-nums">{t.overall}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="pop-card p-6" aria-labelledby="cert-h">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="cert-h" className="text-xl font-black">Certificates</h2>
            <p className="text-sm text-pop-muted">
              One certificate per participant. Places follow the final ranking (tied teams share a place).{" "}
              {sigs === 0 ? <strong className="text-pop-coral-ink">Upload a founder signature under People & judges first.</strong> : `${sigs} founder signature(s) ready.`}
            </p>
          </div>
          <CertificateControls disabled={!s.results_finalized || sigs === 0} />
        </div>
        {!s.results_finalized && <p className="mt-3 text-sm font-semibold text-pop-muted">Finalize the results to issue certificates.</p>}
        {certs.length > 0 && (
          <>
            <a href="/api/competition/certificates?all=1" className="pop-btn pop-btn-ink mt-5 !shadow-none">
              Download all ({certs.length}) as one PDF
            </a>
            <ul className="mt-5 grid gap-2 md:grid-cols-2">
              {certs.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 rounded-2xl bg-pop-cream px-4 py-3 text-sm">
                  <span>
                    <strong>{c.full_name}</strong> · {c.team} · {AWARD_LABEL[c.award]}
                    <span className="block text-xs text-pop-muted">{c.number}</span>
                  </span>
                  <a href={`/api/competition/certificates?id=${c.id}`} className="font-bold text-pop-orange-ink underline underline-offset-2">PDF</a>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
