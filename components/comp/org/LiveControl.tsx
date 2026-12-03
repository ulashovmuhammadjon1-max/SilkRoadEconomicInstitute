"use client";

import { useEffect, useState, useActionState } from "react";
import type { AdminState } from "@/lib/server/comp/admin";
import { deleteAnnouncement, generateCode, markPresented, postAnnouncement, resetCompetition, roundAction, setCode, setCodeFlags, setStatus, setTeamAccess } from "@/app/competition/organizer/actions";
import { teamColor } from "@/lib/comp/ui";
import { Countdown, remainingMs } from "../Countdown";
import { useNow } from "../useLive";
import { Act } from "./Act";
import { useToast } from "./Toast";

const STAGE_LABEL = { locked: "Locked", unlocked: "Unlocked: ready", discussion: "Discussion", presentation: "Presentations", completed: "Completed" } as const;

export function LiveControl({ initial, titles }: { initial: AdminState; titles: Record<number, string> }) {
  const [st, setSt] = useState(initial);
  const [offset, setOffset] = useState(initial.serverNow - Date.now());
  const [shownCode, setShownCode] = useState<string | null>(null);
  const [present, setPresent] = useState(false);
  const toast = useToast();
  useNow(500);
  useEffect(() => {
    const tick = async () => {
      try {
        const r = await fetch("/api/competition/admin-state", { cache: "no-store" });
        if (r.ok) {
          const d = (await r.json()) as AdminState;
          setSt(d);
          setOffset(d.serverNow - Date.now());
        }
      } catch {}
    };
    const id = setInterval(tick, 2000);
    return () => clearInterval(id);
  }, []);
  const refresh = async () => {
    const r = await fetch("/api/competition/admin-state", { cache: "no-store" });
    if (r.ok) setSt(await r.json());
  };
  const s = st.settings;
  const active = st.rounds.find((r) => ["unlocked", "discussion", "presentation"].includes(r.stage));
  const [annState, annAction, annPending] = useActionState(async (p: { ok: boolean; message?: string }, f: FormData) => {
    const r = await postAnnouncement(p, f);
    if (r.message) toast(r.message, r.ok);
    await refresh();
    return r;
  }, { ok: true });
  const [codeInput, setCodeInput] = useState("");
  const [resetText, setResetText] = useState("");

  return (
    <div className="grid gap-6 xl:grid-cols-12">
      {/* Competition status */}
      <section className="pop-card p-6 xl:col-span-7" aria-labelledby="status-h">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="status-h" className="text-xl font-black">Competition</h2>
          <span className="pop-chip bg-pop-ink text-white">{s.status}</span>
        </div>
        <p className="mt-1 text-sm text-pop-muted">{st.teams.length} of {s.maxTeams} teams registered · {st.teams.filter((t) => t.access).length} entered the code</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Act label={s.status === "paused" ? "Resume competition" : "Start competition (Live)"} variant="orange" disabled={s.status === "live"} run={async () => { const r = await setStatus("live"); await refresh(); return r; }} />
          <Act label="Pause" variant="ghost" disabled={s.status !== "live"} run={async () => { const r = await setStatus("paused"); await refresh(); return r; }} />
          <Act label="End competition" variant="ghost" disabled={s.status === "ended"} confirm="End the competition? Teams will no longer be able to edit or submit." run={async () => { const r = await setStatus("ended"); await refresh(); return r; }} />
        </div>
      </section>

      {/* Access code */}
      <section className="rounded-[28px] bg-pop-ink p-6 text-white xl:col-span-5" aria-labelledby="code-h">
        <h2 id="code-h" className="text-xl font-black">Access code</h2>
        <p className="mt-1 text-sm text-white/70">
          {s.hasCode ? "A code is set (stored encrypted; it can't be shown again)." : "No code yet."} · {s.codeActive ? "Accepting entries" : "Not accepting entries"} · {s.codeRequired ? "Required" : "Not required"}
        </p>
        {shownCode && (
          <div className="mt-4 rounded-2xl bg-white/10 p-4 text-center">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-pop-yellow">Announce this code</p>
            <p className="mt-1 font-mono text-4xl font-bold tracking-[0.15em]">{shownCode}</p>
            <button type="button" onClick={() => setPresent(true)} className="mt-3 text-sm font-bold text-pop-yellow underline underline-offset-4">
              Show full screen
            </button>
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <Act label="Generate new code" variant="orange" confirm={s.hasCode ? "Replace the current code? Teams that already entered keep their access." : undefined} run={async () => { const r = await generateCode(); if (r.code) setShownCode(r.code); await refresh(); return r; }} />
          <Act label={s.codeActive ? "Stop accepting code" : "Start accepting code"} variant="teal" run={async () => { const r = await setCodeFlags(!s.codeActive, s.codeRequired); await refresh(); return r; }} />
        </div>
        <div className="mt-4 flex gap-2">
          <label htmlFor="own-code" className="sr-only">Set your own code</label>
          <input id="own-code" value={codeInput} onChange={(e) => setCodeInput(e.target.value.toUpperCase())} placeholder="Or type your own, e.g. ECON2026" className="min-h-11 flex-1 rounded-full border-2 border-white/20 bg-white/5 px-4 font-mono text-white outline-none placeholder:text-white/40 focus:border-pop-orange" />
          <Act label="Set" variant="ghost" run={async () => { const r = await setCode(codeInput); if (r.code) { setShownCode(r.code); setCodeInput(""); } await refresh(); return r; }} />
        </div>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <button type="button" className="font-semibold text-white/80 underline underline-offset-4 hover:text-white" onClick={async () => { const r = await setCodeFlags(s.codeActive, !s.codeRequired); toast(r.message ?? (r.ok ? "Updated." : "Failed"), r.ok); refresh(); }}>
            {s.codeRequired ? "Don't require a code" : "Require a code"}
          </button>
          <button type="button" className="font-semibold text-white/80 underline underline-offset-4 hover:text-white" onClick={async () => { if (!confirm("Reset access for all teams? They will need to enter the code again.")) return; const r = await setTeamAccess("all", false); toast(r.message ?? "", r.ok); refresh(); }}>
            Reset all team access
          </button>
        </div>
      </section>

      {/* Rounds */}
      {st.rounds.map((r) => {
        const ms = remainingMs(r.timer, offset);
        return (
          <section key={r.round} className={`p-6 xl:col-span-4 ${r === active ? "rounded-[28px] bg-pop-paper ring-4 ring-pop-orange" : "pop-card"}`} aria-labelledby={`r${r.round}`}>
            <div className="flex items-center justify-between gap-2">
              <h2 id={`r${r.round}`} className="text-lg font-black">Case 0{r.round}</h2>
              <span className={`pop-chip ${r.stage === "discussion" ? "bg-pop-orange text-pop-ink" : r.stage === "presentation" ? "bg-pop-teal text-pop-ink" : r.stage === "completed" ? "bg-pop-ink text-white" : "bg-pop-line text-pop-ink"}`}>{STAGE_LABEL[r.stage]}</span>
            </div>
            <p className="mt-1 line-clamp-2 text-sm text-pop-muted">{titles[r.round]}</p>
            {r.stage === "discussion" && (
              <div className="mt-4 rounded-3xl bg-pop-ink p-4">
                <div className="mx-auto w-40"><Countdown timer={r.timer} offset={offset} total={s.discussionSeconds * 1000} /></div>
                {ms <= 0 && r.timer.state !== "paused" && <p className="mt-2 text-center text-sm font-bold text-pop-coral">Time is up: end the discussion to open presentations.</p>}
              </div>
            )}
            {r.stage === "presentation" && r.presentationEndsAt && (
              <p className="mt-3 text-sm font-semibold">Submissions close at <time suppressHydrationWarning>{new Date(r.presentationEndsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time></p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {r.stage === "locked" && <Act label="Unlock case" run={async () => { const x = await roundAction(r.round, "unlock"); refresh(); return x; }} />}
              {r.stage === "unlocked" && <Act label={`Start ${Math.round(s.discussionSeconds / 60)}-min timer`} variant="orange" run={async () => { const x = await roundAction(r.round, "start"); refresh(); return x; }} />}
              {r.stage === "unlocked" && <Act label="Lock again" variant="ghost" size="sm" run={async () => { const x = await roundAction(r.round, "relock"); refresh(); return x; }} />}
              {r.stage === "discussion" && r.timer.state === "running" && <Act label="Pause timer" variant="ghost" run={async () => { const x = await roundAction(r.round, "pause"); refresh(); return x; }} />}
              {r.stage === "discussion" && r.timer.state === "paused" && <Act label="Resume timer" variant="orange" run={async () => { const x = await roundAction(r.round, "resume"); refresh(); return x; }} />}
              {r.stage === "discussion" && <Act label="+1 min" variant="ghost" size="sm" run={async () => { const x = await roundAction(r.round, "add", 60); refresh(); return x; }} />}
              {r.stage === "discussion" && <Act label="End discussion → presentations" variant="ink" confirm="End the discussion now and open the presentation stage?" run={async () => { const x = await roundAction(r.round, "end"); refresh(); return x; }} />}
              {r.stage === "presentation" && <Act label="+5 min deadline" variant="ghost" size="sm" run={async () => { const x = await roundAction(r.round, "extend", 300); refresh(); return x; }} />}
              {r.stage === "presentation" && <Act label="Complete case" variant="orange" confirm="Complete this case? Submissions close and the next case can be unlocked." run={async () => { const x = await roundAction(r.round, "complete"); refresh(); return x; }} />}
            </div>
          </section>
        );
      })}

      {/* Team progress */}
      <section className="pop-card overflow-hidden p-0 xl:col-span-8" aria-labelledby="prog-h">
        <div className="p-6 pb-3">
          <h2 id="prog-h" className="text-xl font-black">Teams {active ? `· Case 0${active.round}` : ""}</h2>
          <p className="text-sm text-pop-muted">Mark each team&rsquo;s presentation once its leader has presented.</p>
        </div>
        {st.teams.length === 0 ? (
          <p className="px-6 pb-6 text-pop-muted">No teams have registered yet.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Scrollable table">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-pop-cream text-xs uppercase tracking-[0.1em] text-pop-muted">
                <tr>
                  <th scope="col" className="px-6 py-3">Team</th>
                  <th scope="col" className="px-3 py-3">Code</th>
                  {[1, 2, 3].map((n) => <th key={n} scope="col" className="px-3 py-3">Case 0{n}</th>)}
                </tr>
              </thead>
              <tbody>
                {st.teams.map((t) => (
                  <tr key={t.id} className="border-t border-pop-line">
                    <th scope="row" className="px-6 py-3 font-bold">
                      <span className="mr-2 inline-block h-3 w-3 rounded-full align-middle" style={{ background: teamColor(t.color) }} aria-hidden="true" />
                      {t.name}
                    </th>
                    <td className="px-3 py-3">
                      {t.access ? <span className="font-bold text-pop-teal-ink">In</span> : (
                        <button type="button" onClick={async () => { const r = await setTeamAccess(t.id, true); toast(r.message ?? "", r.ok); refresh(); }} className="font-semibold text-pop-orange-ink underline underline-offset-2">Let in</button>
                      )}
                    </td>
                    {[1, 2, 3].map((n) => {
                      const sub = t.subs.find((x) => x.round === n);
                      return (
                        <td key={n} className="px-3 py-3">
                          <span className="block font-semibold">{sub ? "Submitted" : "—"}</span>
                          <label className="mt-1 inline-flex items-center gap-1.5 text-xs">
                            <input type="checkbox" checked={Boolean(sub?.presented)} onChange={async (e) => { await markPresented(t.id, n, e.target.checked); refresh(); }} className="h-4 w-4 accent-pop-orange" />
                            Presented
                          </label>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Announcements */}
      <section className="pop-card p-6 xl:col-span-4" aria-labelledby="ann-h">
        <h2 id="ann-h" className="text-xl font-black">Announcements</h2>
        <form action={annAction} className="mt-4 space-y-3" key={st.announcements[0]?.id ?? 0}>
          <label htmlFor="ann-title" className="sr-only">Title</label>
          <input id="ann-title" name="title" required maxLength={120} placeholder="e.g. Case 02 begins in five minutes" className="pop-input" />
          <label htmlFor="ann-body" className="sr-only">Details</label>
          <textarea id="ann-body" name="body" rows={2} maxLength={1000} placeholder="Optional details" className="pop-input py-3" />
          <button type="submit" disabled={annPending} className="pop-btn pop-btn-orange w-full justify-center">{annPending ? "Publishing…" : "Publish to all teams"}</button>
          {!annState.ok && <p role="alert" className="text-sm font-semibold text-pop-coral-ink">{annState.message}</p>}
        </form>
        <ul className="mt-5 max-h-80 space-y-2 overflow-y-auto">
          {st.announcements.map((a) => (
            <li key={a.id} className="flex items-start gap-3 rounded-2xl bg-pop-cream p-3">
              <div className="min-w-0 flex-1">
                <p className="font-bold">{a.title}</p>
                {a.body && <p className="text-sm text-pop-muted">{a.body}</p>}
              </div>
              <button type="button" aria-label={`Delete announcement: ${a.title}`} onClick={async () => { await deleteAnnouncement(a.id); refresh(); }} className="text-sm font-bold text-pop-coral-ink">✕</button>
            </li>
          ))}
        </ul>
      </section>

      {/* Danger zone */}
      <section className="rounded-[28px] border-2 border-dashed border-pop-coral-ink p-6 xl:col-span-12" aria-labelledby="reset-h">
        <h2 id="reset-h" className="text-lg font-black text-pop-coral-ink">Reset</h2>
        <p className="mt-1 text-sm text-pop-muted">Deletes workspaces, submissions, scores, announcements and certificates, and locks all cases. Use it after a rehearsal.</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label htmlFor="reset-confirm" className="text-sm font-semibold">Type RESET</label>
          <input id="reset-confirm" value={resetText} onChange={(e) => setResetText(e.target.value)} className="pop-input max-w-[10rem]" autoComplete="off" />
          <Act label="Reset competition (keep teams)" variant="danger" disabled={resetText !== "RESET"} run={async () => { const r = await resetCompetition(resetText, false); setResetText(""); refresh(); return r; }} />
          <Act label="Reset everything incl. teams" variant="danger" disabled={resetText !== "RESET"} confirm="This also deletes ALL registered teams. Continue?" run={async () => { const r = await resetCompetition(resetText, true); setResetText(""); refresh(); return r; }} />
        </div>
      </section>

      {present && shownCode && (
        <div role="dialog" aria-modal="true" aria-label="Competition code" className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-pop-ink text-white" onClick={() => setPresent(false)}>
          <p className="text-xl font-bold uppercase tracking-[0.3em] text-pop-yellow">Competition code</p>
          <p className="mt-6 font-mono text-[clamp(4rem,14vw,12rem)] font-bold tracking-[0.12em]">{shownCode}</p>
          <p className="mt-6 text-lg text-white/70">Open your team dashboard → Enter Competition</p>
          <button type="button" className="pop-btn pop-btn-orange mt-10" onClick={() => setPresent(false)}>Close</button>
        </div>
      )}
    </div>
  );
}
