"use client";

import { useState } from "react";
import { createJudge, resetJudgePassword, setJudgeActive } from "@/app/competition/organizer/actions";
import { Act } from "./Act";
import { Field, FormAct } from "./FormAct";

export function JudgeAccounts({ judges }: { judges: { id: string; name: string; username: string; active: boolean; scored: number }[] }) {
  const [pw, setPw] = useState<Record<string, string>>({});
  return (
    <div className="space-y-4">
      <ul className="space-y-3">
        {judges.map((j) => (
          <li key={j.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-pop-cream p-4">
            <div className="min-w-0 flex-1">
              <p className="font-bold">
                {j.name} {j.username === "organizer" && <span className="pop-chip ml-1 bg-pop-orange text-pop-ink">You</span>}
              </p>
              <p className="text-sm text-pop-muted">
                {j.username === "organizer" ? "Signs in with the organizer password" : `Username: ${j.username}`} · {j.scored} scores · {j.active ? "active" : "disabled"}
              </p>
            </div>
            {j.username !== "organizer" && (
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor={`pw-${j.id}`} className="sr-only">New password for {j.name}</label>
                <input id={`pw-${j.id}`} type="password" autoComplete="new-password" placeholder="New password" value={pw[j.id] ?? ""} onChange={(e) => setPw((s) => ({ ...s, [j.id]: e.target.value }))} className="pop-input min-h-10 w-40" />
                <Act label="Set password" variant="ghost" size="sm" disabled={(pw[j.id] ?? "").length < 10} run={async () => { const r = await resetJudgePassword(j.id, pw[j.id] ?? ""); setPw((s) => ({ ...s, [j.id]: "" })); return r; }} />
                <Act label={j.active ? "Disable" : "Enable"} variant="ghost" size="sm" run={() => setJudgeActive(j.id, !j.active)} />
              </div>
            )}
          </li>
        ))}
      </ul>
      <FormAct action={createJudge} submit="Create judge account" className="rounded-3xl border-2 border-dashed border-pop-line p-5">
        <p className="mb-3 font-bold">New judge account</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Name" name="name" required maxLength={80} />
          <Field label="Username" name="username" required maxLength={32} hint="lowercase, e.g. judge.karimova" />
          <Field label="Password" name="password" type="password" required hint="At least 10 characters" />
        </div>
      </FormAct>
    </div>
  );
}
