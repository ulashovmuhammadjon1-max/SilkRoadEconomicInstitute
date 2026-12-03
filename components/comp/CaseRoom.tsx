"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { TeamLiveState } from "@/lib/server/comp/live";
import { Countdown, remainingMs } from "./Countdown";
import { SubmissionForm } from "./SubmissionForm";
import { useLive, useNow } from "./useLive";
import { Workspace } from "./Workspace";

type CaseData = { round_number: number; title: string; summary: string; background: string; indicators: { label: string; value: string }[]; population: string; challenge: string; questions: string[]; instructions: string };

export function CaseRoom({ initial, data, me, isLeader, submission }: { initial: TeamLiveState; data: CaseData; me: string; isLeader: boolean; submission: Record<string, string> | null }) {
  const { state, offset } = useLive(initial);
  const router = useRouter();
  useNow(500);
  const r = state.rounds.find((x) => x.round === data.round_number)!;
  const [ws, setWs] = useState<Record<string, string>>({});
  const onFields = useCallback((f: Record<string, string>) => setWs(f), []);
  const c = state.competition;
  const timeUp = r.stage === "discussion" && (r.timer.state === "over" || (r.timer.state === "running" && remainingMs(r.timer, offset) <= 0));
  const submissionOpen =
    c.status === "live" && ((r.stage === "presentation" && (!r.presentationEndsAt || new Date(r.presentationEndsAt).getTime() > Date.now() + offset)) || (r.stage === "discussion" && r.timer.state !== "idle"));

  useEffect(() => {
    if (!state.access) router.replace("/competition/team");
  }, [state.access, router]);

  const banner =
    c.status === "paused"
      ? { t: "Competition paused", d: "The organizers have paused the competition. Stay on this page.", cls: "bg-pop-yellow text-pop-ink" }
      : r.stage === "discussion" && r.timer.state === "idle"
        ? { t: "Get ready", d: "Read the case. The 10-minute discussion starts when the organizers start the timer.", cls: "bg-white/10 text-white" }
        : timeUp
          ? { t: "Discussion Time Is Over.", d: c.lockAtTimeUp ? "The workspace is now closed. Team leaders: finalise your recommendation and prepare to present." : "Team leaders: finalise your recommendation and prepare to present.", cls: "bg-pop-coral text-pop-ink" }
          : r.stage === "presentation"
            ? { t: "Presentation stage", d: "Team leaders present to the judges. Submit or update your final recommendation before the deadline.", cls: "bg-pop-teal text-pop-ink" }
            : r.stage === "completed"
              ? { t: "This case is complete", d: "Wait for the organizers to open the next case.", cls: "bg-white text-pop-ink" }
              : null;

  return (
    <div className="page py-8 md:py-12">
      <Link href="/competition/team" className="text-sm font-bold text-pop-muted hover:text-pop-ink">
        ← Team dashboard
      </Link>
      <div className="mt-4 grid gap-6 lg:grid-cols-12">
        {/* Timer column */}
        <aside className="lg:sticky lg:top-24 lg:col-span-4 lg:self-start" aria-label="Timer and stage">
          <div className="rounded-[32px] bg-pop-ink p-6 text-white">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-pop-yellow">Case 0{data.round_number} · Discussion</p>
            <div className="mt-5">
              <Countdown timer={r.timer} offset={offset} total={c.discussionSeconds * 1000} />
            </div>
            {banner && (
              <div role="status" className={`mt-6 rounded-2xl p-4 ${banner.cls}`}>
                <p className="text-lg font-black">{banner.t}</p>
                <p className="mt-1 text-sm font-medium">{banner.d}</p>
              </div>
            )}
          </div>
        </aside>

        {/* Case */}
        <article className="space-y-6 lg:col-span-8" aria-labelledby="case-title">
          <header className="pop-card p-6 md:p-9">
            <p className="pop-label !text-pop-orange-ink">Case 0{data.round_number}</p>
            <h1 id="case-title" className="mt-2 text-4xl font-black leading-tight tracking-tight md:text-5xl">
              {data.title}
            </h1>
            {data.summary && <p className="mt-4 text-lg text-pop-muted">{data.summary}</p>}
          </header>
          <div className="grid gap-6 md:grid-cols-2">
            {data.background && (
              <section className="pop-card p-6 md:col-span-2">
                <h2 className="pop-label">Background</h2>
                <p className="mt-3 whitespace-pre-line leading-relaxed">{data.background}</p>
              </section>
            )}
            {data.indicators.length > 0 && (
              <section className="pop-card p-6">
                <h2 className="pop-label">Key indicators</h2>
                <dl className="mt-3 divide-y divide-pop-line">
                  {data.indicators.map((x) => (
                    <div key={x.label} className="flex justify-between gap-4 py-2.5">
                      <dt className="text-pop-muted">{x.label}</dt>
                      <dd className="font-mono font-bold">{x.value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
            {data.population && (
              <section className="pop-card p-6">
                <h2 className="pop-label">Who is affected</h2>
                <p className="mt-3 leading-relaxed">{data.population}</p>
              </section>
            )}
            {data.challenge && (
              <section className="rounded-[28px] bg-pop-yellow p-6 md:col-span-2">
                <h2 className="text-xs font-bold uppercase tracking-[0.14em]">Your challenge</h2>
                <p className="mt-2 text-xl font-extrabold leading-snug">{data.challenge}</p>
              </section>
            )}
            {data.questions.length > 0 && (
              <section className="pop-card p-6">
                <h2 className="pop-label">Guiding questions</h2>
                <ol className="mt-3 list-decimal space-y-2 pl-5">
                  {data.questions.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ol>
              </section>
            )}
            {data.instructions && (
              <section className="pop-card p-6">
                <h2 className="pop-label">Instructions</h2>
                <p className="mt-3 whitespace-pre-line leading-relaxed">{data.instructions}</p>
              </section>
            )}
          </div>

          <section className="pop-card p-6 md:p-8" aria-label="Team workspace">
            <Workspace round={data.round_number} me={me} onFieldsChange={onFields} />
          </section>

          <section className="pop-card p-6 md:p-8" aria-label="Final recommendation">
            <SubmissionForm round={data.round_number} workspace={ws} existing={submission} open={submissionOpen} isLeader={isLeader} submitted={Boolean(r.submittedAt)} />
          </section>
        </article>
      </div>
    </div>
  );
}
