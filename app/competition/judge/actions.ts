"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCriteria, totalMax } from "@/lib/server/comp/criteria";
import { query } from "@/lib/server/db";
import { rateLimit } from "@/lib/server/ratelimit";
import { endSession, getSession, getSettings, judgeLogin } from "@/lib/server/comp/core";

type R = { ok: boolean; message?: string };

export async function loginJudge(_: R, f: FormData): Promise<R> {
  if (!(await rateLimit("comp-judge-login", 8, 60))) return { ok: false, message: "Too many attempts. Wait a minute." };
  const ok = await judgeLogin(String(f.get("username") ?? ""), String(f.get("password") ?? ""));
  if (!ok) return { ok: false, message: "Wrong username or password." };
  redirect("/competition/judge");
}

export async function logoutJudge() {
  await endSession();
  redirect("/competition");
}

/** Save (or update) this judge's own score. Locked once results are finalized. */
export async function saveScore(_: R, f: FormData): Promise<R> {
  const s = await getSession();
  if (!s || (s.kind !== "judge" && s.kind !== "organizer")) return { ok: false, message: "Please sign in as a judge." };
  const settings = await getSettings();
  if (settings.results_finalized) return { ok: false, message: "Results are finalized: scores can no longer change." };
  const teamId = String(f.get("team") ?? "");
  const round = Number(f.get("round"));
  if (!/^[0-9a-f-]{36}$/.test(teamId) || ![1, 2, 3].includes(round)) return { ok: false, message: "Bad request." };
  const team = await query("select 1 from comp_teams where id = $1 and status = 'registered'", [teamId]);
  if (!team.length) return { ok: false, message: "Team not found." };
  const criteria = await getCriteria();
  const vals: number[] = [];
  for (const c of criteria) {
    if (c.max === 0) {
      vals.push(0); // category not used in this competition
      continue;
    }
    const raw = String(f.get(c.key) ?? "").trim();
    const v = Number(raw);
    if (raw === "" || !Number.isInteger(v) || v < 0 || v > c.max) return { ok: false, message: `${c.label}: enter a whole number from 0 to ${c.max}.` };
    vals.push(v);
  }
  const comments = String(f.get("comments") ?? "").slice(0, 4000);
  await query(
    `insert into comp_scores (judge_id, team_id, round_number, understanding, reasoning, feasibility, creativity, presentation, comments, updated_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9, now())
     on conflict (judge_id, team_id, round_number) do update set understanding=$4, reasoning=$5, feasibility=$6, creativity=$7, presentation=$8, comments=$9, updated_at=now()`,
    [s.judgeId, teamId, round, ...vals, comments],
  );
  revalidatePath("/competition/judge", "layout");
  return { ok: true, message: `Saved: ${vals.reduce((a, b) => a + b, 0)} / ${totalMax(criteria)}` };
}
