"use client";

import { useState, useTransition } from "react";
import { joinTeam } from "@/app/competition/actions";
import { teamColor } from "@/lib/comp/ui";

export function JoinPicker({ teamId, joinKey, members }: { teamId: string; joinKey: string; members: { id: string; name: string; leader: boolean }[] }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div>
      <ul className="grid gap-3">
        {members.map((m, i) => (
          <li key={m.id}>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await joinTeam(teamId, joinKey, m.id);
                  if (r && !r.ok) setMsg(r.message ?? "Something went wrong.");
                })
              }
              className="flex w-full items-center gap-4 rounded-2xl border-2 border-pop-line bg-pop-paper p-4 text-left transition hover:-translate-y-0.5 hover:border-pop-ink disabled:opacity-60"
            >
              <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-full text-lg font-black" style={{ background: teamColor(i * 3) }}>
                {m.name[0]}
              </span>
              <span className="flex-1">
                <span className="block text-lg font-extrabold">{m.name}</span>
                {m.leader && <span className="text-sm font-semibold text-pop-orange-ink">Team leader</span>}
              </span>
              <span aria-hidden="true" className="text-xl">→</span>
            </button>
          </li>
        ))}
      </ul>
      {msg && (
        <p role="alert" className="mt-4 font-semibold text-pop-coral-ink">
          {msg}
        </p>
      )}
    </div>
  );
}
