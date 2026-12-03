import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ScoreForm } from "@/components/comp/ScoreForm";
import { SUBMISSION_FIELDS } from "@/lib/comp/ui";
import { query } from "@/lib/server/db";
import { getSettings, requireJudge } from "@/lib/server/comp/core";
import { getCriteria } from "@/lib/server/comp/criteria";

export const metadata: Metadata = { title: "Score a team", robots: { index: false } };

export default async function ScorePage({ params }: { params: Promise<{ team: string; round: string }> }) {
  const s = await requireJudge();
  const { team, round: r } = await params;
  const round = Number(r);
  if (!/^[0-9a-f-]{36}$/.test(team) || ![1, 2, 3].includes(round)) notFound();
  const t = (await query<{ name: string }>("select name from comp_teams where id = $1 and status = 'registered'", [team]))[0];
  if (!t) notFound();
  const members = await query<{ full_name: string; is_leader: boolean }>("select full_name, is_leader from comp_members where team_id = $1 order by position", [team]);
  const c = (await query<{ title: string; challenge: string; judging_notes: string }>("select title, challenge, judging_notes from comp_cases where round_number = $1", [round]))[0];
  const sub = (await query<Record<string, string> & { submitted_at: Date; presentation_done: boolean }>("select * from comp_submissions where team_id = $1 and round_number = $2", [team, round]))[0];
  const mine = (await query<Record<string, number | string>>("select understanding, reasoning, feasibility, creativity, presentation, comments from comp_scores where judge_id = $1 and team_id = $2 and round_number = $3", [s.judgeId, team, round]))[0];
  const settings = await getSettings();
  const criteria = await getCriteria();
  const teams = await query<{ id: string }>("select id from comp_teams where status = 'registered' order by created_at");
  const idx = teams.findIndex((x) => x.id === team);
  const next = teams[idx + 1];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/competition/judge" className="text-sm font-bold text-pop-muted">← All teams</Link>
        <div className="flex gap-2">
          {[1, 2, 3].map((n) => (
            <Link key={n} href={`/competition/judge/${team}/${n}`} aria-current={n === round ? "page" : undefined} className={`rounded-full px-4 py-2 text-sm font-bold ${n === round ? "bg-pop-ink text-white" : "bg-pop-paper"}`}>
              Case 0{n}
            </Link>
          ))}
          {next && <Link href={`/competition/judge/${next.id}/${round}`} className="rounded-full bg-pop-orange px-4 py-2 text-sm font-bold text-pop-ink">Next team →</Link>}
        </div>
      </div>
      <div className="mt-5 grid gap-6 lg:grid-cols-12">
        <article className="space-y-5 lg:col-span-7">
          <header className="pop-card p-6">
            <p className="pop-label">Case 0{round} · {c?.title}</p>
            <h2 className="mt-1 text-3xl font-black">{t.name}</h2>
            <p className="mt-1 text-sm text-pop-muted">{members.map((m) => `${m.full_name}${m.is_leader ? " (leader)" : ""}`).join(" · ")}</p>
          </header>
          <section className="pop-card p-6" aria-labelledby="sub-h">
            <h3 id="sub-h" className="pop-label">
              Submission {sub ? `· ${sub.submitted_at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}${sub.presentation_done ? " · presented" : ""}` : ""}
            </h3>
            {sub ? (
              <dl className="mt-4 space-y-4">
                {SUBMISSION_FIELDS.map((f) => (
                  <div key={f.key}>
                    <dt className="font-extrabold">{f.label}</dt>
                    <dd className="mt-1 whitespace-pre-line leading-relaxed text-pop-muted">{sub[f.key]}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-3 text-pop-muted">This team hasn&rsquo;t submitted a written recommendation for this case. You can still score the presentation.</p>
            )}
          </section>
          {c?.judging_notes && (
            <section className="rounded-[28px] border-2 border-dashed border-pop-teal p-6" aria-labelledby="notes-h">
              <h3 id="notes-h" className="pop-label !text-pop-teal-ink">Judging notes (private)</h3>
              <p className="mt-3 whitespace-pre-line">{c.judging_notes}</p>
            </section>
          )}
        </article>
        <section className="pop-card p-6 lg:sticky lg:top-24 lg:col-span-5 lg:self-start" aria-label="Your score">
          <ScoreForm key={`${team}-${round}`} teamId={team} round={round} initial={mine ?? null} locked={settings.results_finalized} criteria={criteria} />
        </section>
      </div>
    </div>
  );
}
