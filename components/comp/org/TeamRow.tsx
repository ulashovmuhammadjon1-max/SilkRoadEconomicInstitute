"use client";

import Link from "next/link";
import { useState } from "react";
import { newInviteLink, removeTeam, setTeamAccess, updateTeam } from "@/app/competition/organizer/actions";
import { teamColor } from "@/lib/comp/ui";
import { Act } from "./Act";
import { Field, FormAct } from "./FormAct";

export type TeamInfo = {
  id: string; name: string; grade: string; email: string | null; color: number; created_at: string; access: boolean;
  members: { position: number; full_name: string; is_leader: boolean }[]; submitted: number[]; current: string;
};

export function TeamRow({ t }: { t: TeamInfo }) {
  const [edit, setEdit] = useState(false);
  const [confirmName, setConfirmName] = useState("");
  const leader = t.members.find((m) => m.is_leader);
  return (
    <li className="pop-card p-5">
      <div className="flex flex-wrap items-start gap-4">
        <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-xl font-black" style={{ background: teamColor(t.color) }}>
          {t.name[0]?.toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-lg font-black">{t.name}</p>
          <p className="text-sm text-pop-muted">
            Grade {t.grade} · registered <time dateTime={new Date(t.created_at).toISOString()} suppressHydrationWarning>{new Date(t.created_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</time>
            {t.email ? ` · ${t.email}` : ""}
          </p>
          <p className="mt-2 text-sm">
            {t.members.map((m) => m.full_name).join(" · ")} · <strong>Leader:</strong> {leader?.full_name}
          </p>
          <p className="mt-1 text-sm">
            <strong>Access:</strong> {t.access ? "entered" : "not yet"} · <strong>Now:</strong> {t.current} · <strong>Submitted:</strong> {t.submitted.length ? t.submitted.map((r) => `Case 0${r}`).join(", ") : "none"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/competition/organizer/teams/${t.id}`} className="pop-btn pop-btn-ghost min-h-10 px-4 text-sm">View work</Link>
          <button type="button" onClick={() => setEdit((e) => !e)} aria-expanded={edit} className="pop-btn pop-btn-ghost min-h-10 px-4 text-sm">
            {edit ? "Close" : "Edit"}
          </button>
        </div>
      </div>
      {edit && (
        <div className="mt-5 grid gap-6 border-t border-pop-line pt-5 lg:grid-cols-2">
          <FormAct action={updateTeam} submit="Save team">
            <input type="hidden" name="id" value={t.id} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Team name" name="name" defaultValue={t.name} required maxLength={60} />
              <Field label="Grade" name="grade" defaultValue={t.grade} required maxLength={30} />
              {t.members.map((m) => (
                <Field key={m.position} label={`Member ${m.position}`} name={`member${m.position}`} defaultValue={m.full_name} required maxLength={80} />
              ))}
              <div>
                <label htmlFor={`leader-${t.id}`} className="mb-1.5 block text-sm font-bold">Leader</label>
                <select id={`leader-${t.id}`} name="leader" defaultValue={String(leader?.position ?? 1)} className="pop-input">
                  {t.members.map((m) => (
                    <option key={m.position} value={m.position}>{m.full_name}</option>
                  ))}
                </select>
              </div>
            </div>
          </FormAct>
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Act label={t.access ? "Reset access" : "Let team in"} variant="teal" size="sm" run={() => setTeamAccess(t.id, !t.access)} />
              <Act label="New invite link" variant="ghost" size="sm" confirm="Create a new invite link? The old link stops working and members on other devices are signed out." run={() => newInviteLink(t.id)} />
            </div>
            <div className="rounded-2xl border-2 border-dashed border-pop-coral-ink p-4">
              <p className="text-sm font-bold text-pop-coral-ink">Remove this registration</p>
              <label htmlFor={`rm-${t.id}`} className="mt-2 block text-xs text-pop-muted">Type the team name to confirm</label>
              <div className="mt-1 flex gap-2">
                <input id={`rm-${t.id}`} value={confirmName} onChange={(e) => setConfirmName(e.target.value)} className="pop-input min-h-10" autoComplete="off" />
                <Act label="Remove" variant="danger" size="sm" disabled={confirmName !== t.name} run={() => removeTeam(t.id, confirmName)} />
              </div>
            </div>
          </div>
        </div>
      )}
    </li>
  );
}
