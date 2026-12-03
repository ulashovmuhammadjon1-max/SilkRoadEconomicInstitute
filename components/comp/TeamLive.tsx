"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import type { TeamLiveState } from "@/lib/server/comp/live";
import { AccessCode } from "./AccessCode";
import { Countdown } from "./Countdown";
import { useLive } from "./useLive";

const STATUS = {
  locked: { label: "Locked", cls: "bg-pop-line text-pop-muted", icon: "🔒" },
  upcoming: { label: "Upcoming", cls: "bg-pop-yellow text-pop-ink", icon: "⏳" },
  active: { label: "Active", cls: "bg-pop-orange text-pop-ink", icon: "●" },
  submitted: { label: "Submitted", cls: "bg-pop-teal text-pop-ink", icon: "✓" },
  completed: { label: "Completed", cls: "bg-pop-ink text-white", icon: "★" },
} as const;

const STAGE_TEXT = {
  locked: "Waiting for the organizers",
  unlocked: "Ready: waiting for the timer to start",
  discussion: "Discussion in progress",
  presentation: "Presentations",
  completed: "Finished",
} as const;

/** Live part of the team dashboard: competition journey, access, announcements. */
export function TeamLive({ initial, titles, isLeader }: { initial: TeamLiveState; titles: Record<number, string>; isLeader: boolean }) {
  const { state, offset, online } = useLive(initial);
  const router = useRouter();
  const c = state.competition;
  const current = state.rounds.find((r) => r.status === "active" || r.status === "submitted") ?? null;
  const lastAnn = useRef(state.announcements[0]?.id ?? 0);
  const newAnn = state.announcements[0] && state.announcements[0].id !== lastAnn.current;
  useEffect(() => {
    if (state.access !== initial.access) router.refresh();
  }, [state.access, initial.access, router]);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <section aria-labelledby="journey" className="rounded-[32px] bg-pop-ink p-6 text-white md:p-9 lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="journey" className="text-3xl font-black tracking-tight md:text-4xl">
            Your Competition <span className="font-serif font-normal italic text-pop-orange">Journey</span>
          </h2>
          <span className={`pop-chip ${c.status === "live" ? "bg-pop-teal text-pop-ink" : c.status === "paused" ? "bg-pop-yellow text-pop-ink" : c.status === "ended" ? "bg-white text-pop-ink" : "bg-white/10 text-white"}`}>
            {c.status === "setup" ? "Not started" : c.status === "live" ? "Live" : c.status === "paused" ? "Paused" : "Ended"}
          </span>
        </div>
        {!online && <p className="mt-3 text-sm font-semibold text-pop-yellow">Reconnecting… your work is safe.</p>}

        {!state.access ? (
          <div className="mt-7 rounded-3xl bg-white/[0.06] p-6">
            <p className="text-lg font-bold">On competition day, the organizers will announce a code.</p>
            <p className="mt-1 text-white/70">Enter it to unlock the cases. Any team member can enter it for the whole team.</p>
            <div className="mt-5">
              <AccessCode />
            </div>
          </div>
        ) : (
          current && (
            <div className="mt-7 flex flex-col items-start gap-5 rounded-3xl bg-white/[0.06] p-6 sm:flex-row sm:items-center">
              <div className="flex-1">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-pop-yellow">Now · Case 0{current.round}</p>
                <p className="mt-1 text-2xl font-extrabold">{titles[current.round]}</p>
                <p className="mt-1 text-white/70">{STAGE_TEXT[current.stage]}</p>
              </div>
              {current.stage === "discussion" && (
                <div className="w-36">
                  <Countdown timer={current.timer} offset={offset} total={c.discussionSeconds * 1000} />
                </div>
              )}
              <Link href={`/competition/team/case/${current.round}`} className="pop-btn pop-btn-orange">
                Open Case 0{current.round} <span aria-hidden="true">→</span>
              </Link>
            </div>
          )
        )}

        <ol className="mt-7 grid gap-4 md:grid-cols-3">
          {state.rounds.map((r) => {
            const st = STATUS[r.status];
            const canOpen = state.access && r.stage !== "locked" && r.stage !== "unlocked";
            const inner = (
              <>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm text-white/75">CASE 0{r.round}</span>
                  <span className={`pop-chip ${st.cls}`}>
                    <span aria-hidden="true">{st.icon}</span> {r.round === 1 && r.status === "upcoming" && c.status === "setup" ? "Waiting to begin" : st.label}
                  </span>
                </div>
                <p className="mt-6 text-lg font-extrabold leading-snug">{r.stage === "locked" && r.status === "locked" ? "Locked until the previous case ends" : titles[r.round]}</p>
                <p className="mt-2 text-sm text-white/75" suppressHydrationWarning>{r.submittedAt ? `Submitted ${new Date(r.submittedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : STAGE_TEXT[r.stage]}</p>
              </>
            );
            return (
              <li key={r.round}>
                {canOpen ? (
                  <Link href={`/competition/team/case/${r.round}`} className="block h-full rounded-3xl bg-white/[0.06] p-5 ring-2 ring-transparent transition hover:-translate-y-1 hover:ring-pop-orange">
                    {inner}
                  </Link>
                ) : (
                  <div className={`h-full rounded-3xl p-5 ${r.status === "locked" ? "border-2 border-dashed border-white/15" : "bg-white/[0.06]"}`}>{inner}</div>
                )}
              </li>
            );
          })}
        </ol>
        <p className="mt-5 text-sm text-white/60">
          {state.completedCases} of 3 cases completed{isLeader ? " · You are the team leader: you submit the final recommendation." : ""}
        </p>
      </section>

      <section aria-labelledby="ann" className="pop-card p-6 lg:col-span-4">
        <div className="flex items-center justify-between">
          <h2 id="ann" className="text-xl font-black">
            Announcements
          </h2>
          {newAnn && <span className="pop-chip bg-pop-coral text-pop-ink">New</span>}
        </div>
        <ul aria-live="polite" className="mt-4 space-y-3">
          {state.announcements.length === 0 && <li className="text-pop-muted">No announcements yet. Updates from the organizers appear here instantly.</li>}
          {state.announcements.map((a) => (
            <li key={a.id} className="rounded-2xl bg-pop-cream p-4">
              <p className="font-extrabold">{a.title}</p>
              {a.body && <p className="mt-1 text-sm text-pop-muted">{a.body}</p>}
              <p className="mt-2 text-xs font-semibold text-pop-muted" suppressHydrationWarning>{new Date(a.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>
            </li>
          ))}
        </ul>
        {c.resultsPublished && (
          <Link href="/competition/results" className="pop-btn pop-btn-orange mt-5 w-full justify-center">
            See the results 🏆
          </Link>
        )}
      </section>
    </div>
  );
}
