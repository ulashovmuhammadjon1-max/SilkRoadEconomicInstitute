import { requireSiteAccount } from "@/lib/server/comp/gate";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CaseRoom } from "@/components/comp/CaseRoom";
import { query } from "@/lib/server/db";
import { requireMember, teamHasAccess } from "@/lib/server/comp/core";
import { teamLiveState } from "@/lib/server/comp/live";

export const metadata: Metadata = { title: "Case", robots: { index: false } };

export default async function CasePage({ params }: { params: Promise<{ round: string }> }) {
  await requireSiteAccount("/competition/team");
  const s = await requireMember();
  const round = Number((await params).round);
  if (![1, 2, 3].includes(round)) redirect("/competition/team");
  if (!(await teamHasAccess(s.teamId))) redirect("/competition/team");
  const live = await teamLiveState(s.teamId);
  const r = live.rounds.find((x) => x.round === round)!;
  // Future cases stay hidden until the organizer starts them.
  if (r.stage === "locked" || r.stage === "unlocked") redirect("/competition/team");
  // judging_notes is deliberately not selected.
  const data = (await query<{ round_number: number; title: string; summary: string; background: string; indicators: { label: string; value: string }[]; population: string; challenge: string; questions: string[]; instructions: string }>(
    "select round_number, title, summary, background, indicators, population, challenge, questions, instructions from comp_cases where round_number = $1",
    [round],
  ))[0];
  const sub = (await query<Record<string, string>>(
    "select main_problem, policy, reasoning, outcomes, limitations, submitted_at::text from comp_submissions where team_id = $1 and round_number = $2",
    [s.teamId, round],
  ))[0];
  return <CaseRoom initial={live} data={data} me={s.name} isLeader={s.isLeader} submission={sub ?? null} />;
}
