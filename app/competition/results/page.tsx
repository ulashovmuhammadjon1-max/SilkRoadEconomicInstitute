import { notFound } from "next/navigation";
import { features } from "@/lib/features";
import { getCriteria, totalMax } from "@/lib/server/comp/criteria";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { Confetti } from "@/components/comp/Confetti";
import { teamColor } from "@/lib/comp/ui";
import { query } from "@/lib/server/db";
import { compEnabled, getSettings } from "@/lib/server/comp/core";
import { computeResults } from "@/lib/server/comp/results";

export const metadata: Metadata = { title: "Results" };

const PLACE = {
  1: { label: "1st Place", bg: "#FFC83D", h: "h-56", order: "md:order-2" },
  2: { label: "2nd Place", bg: "#14B8A6", h: "h-44", order: "md:order-1" },
  3: { label: "3rd Place", bg: "#FF7A1A", h: "h-36", order: "md:order-3" },
} as const;

export default async function ResultsPage() {
  if (!features.accounts) notFound();
  const settings = compEnabled() ? await getSettings() : null;
  if (!settings?.results_published) {
    return (
      <section className="page flex min-h-[60vh] flex-col items-center justify-center py-24 text-center">
        <span aria-hidden="true" className="float-y flex h-24 w-24 items-center justify-center rounded-[28px] bg-pop-yellow text-5xl shadow-lg">🏆</span>
        <h1 className="mt-8 text-4xl font-black tracking-tight md:text-5xl">Results are being reviewed.</h1>
        <p className="mt-3 text-lg text-pop-muted">Results have not been published yet. The leaderboard appears here as soon as the judges&rsquo; scores are final and the organizers publish them.</p>
      </section>
    );
  }
  const res = await computeResults();
  const caseMax = totalMax(await getCriteria());
  const members = await query<{ team_id: string; full_name: string }>("select team_id, full_name from comp_members order by position");
  const podium = res.filter((r) => r.rank <= 3);
  return (
    <>
      <Confetti />
      <section className="page py-12 md:py-20">
        <p className="pop-label text-center !text-pop-orange-ink">{settings.name}</p>
        <h1 className="mt-3 text-center text-5xl font-black tracking-tight md:text-7xl">
          The <span className="font-serif font-normal italic">winners</span>
        </h1>
        <ol className="mx-auto mt-14 grid max-w-4xl items-end gap-5 md:grid-cols-3">
          {podium.map((t, i) => {
            const p = PLACE[t.rank as 1 | 2 | 3];
            return (
              <li key={t.teamId} className={`pop-in flex flex-col items-center ${p.order}`} style={{ "--d": `${300 + (3 - t.rank) * 250}ms` } as CSSProperties}>
                <span aria-hidden="true" className="text-5xl">{t.rank === 1 ? "🏆" : t.rank === 2 ? "🥈" : "🥉"}</span>
                <p className="mt-3 text-center text-2xl font-black">{t.name}</p>
                <p className="text-center text-sm text-pop-muted">{members.filter((m) => m.team_id === t.teamId).map((m) => m.full_name).join(" · ")}</p>
                <div className={`mt-4 flex w-full flex-col items-center justify-start rounded-t-[28px] pt-5 ${p.h}`} style={{ background: p.bg }}>
                  <span className="text-xs font-black uppercase tracking-[0.16em] text-pop-ink">{p.label}</span>
                  <span className="mt-1 font-mono text-4xl font-bold tabular-nums text-pop-ink">{t.overall}</span>
                  <span className="text-xs font-semibold text-pop-ink/80">of {caseMax * 3}</span>
                </div>
                <span className="sr-only">{i}</span>
              </li>
            );
          })}
        </ol>

        <div className="pop-card mx-auto mt-14 max-w-5xl overflow-hidden p-0">
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Scrollable table">
            <table className="w-full min-w-[620px] text-left">
              <caption className="sr-only">Final leaderboard</caption>
              <thead className="bg-pop-ink text-xs uppercase tracking-[0.1em] text-white">
                <tr>
                  <th scope="col" className="px-6 py-4">Rank</th>
                  <th scope="col" className="px-3 py-4">Team</th>
                  {[1, 2, 3].map((n) => <th key={n} scope="col" className="px-3 py-4 text-right">Case 0{n}</th>)}
                  <th scope="col" className="px-6 py-4 text-right">Overall</th>
                </tr>
              </thead>
              <tbody>
                {res.map((t) => (
                  <tr key={t.teamId} className={`border-t border-pop-line ${t.rank <= 3 ? "bg-pop-yellow/10" : ""}`}>
                    <td className="px-6 py-4 text-xl font-black tabular-nums">{t.rank}</td>
                    <th scope="row" className="px-3 py-4 font-extrabold">
                      <span className="mr-2 inline-block h-3 w-3 rounded-full align-middle" style={{ background: teamColor(t.color) }} aria-hidden="true" />
                      {t.name}
                    </th>
                    {t.rounds.map((v, i) => <td key={i} className="px-3 py-4 text-right font-mono tabular-nums">{v ?? "—"}</td>)}
                    <td className="px-6 py-4 text-right font-mono text-lg font-bold tabular-nums">{t.overall}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <p className="mt-4 text-center text-sm text-pop-muted">Each case is scored out of {caseMax} (average of the judges&rsquo; scores). Overall is out of {caseMax * 3}.</p>
      </section>
    </>
  );
}
