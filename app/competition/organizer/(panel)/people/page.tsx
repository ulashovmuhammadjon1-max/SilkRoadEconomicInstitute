import type { Metadata } from "next";
import { JudgeAccounts } from "@/components/comp/org/JudgeAccounts";
import { PersonEditor, type P } from "@/components/comp/org/PersonEditor";
import { query } from "@/lib/server/db";

export const metadata: Metadata = { title: "Organizer · People", robots: { index: false } };

export default async function PeoplePage() {
  const people = await query<P>("select id, kind, name, title, photo_id, signature_id from comp_people order by sort, created_at");
  const judges = await query<{ id: string; name: string; username: string; active: boolean; scored: number }>(
    "select j.id, j.name, j.username, j.active, (select count(*)::int from comp_scores s where s.judge_id = j.id) scored from comp_judges j order by j.username = 'organizer' desc, j.created_at",
  );
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      {(["founder", "judge"] as const).map((kind) => (
        <section key={kind} className="pop-card p-6" aria-labelledby={`h-${kind}`}>
          <h2 id={`h-${kind}`} className="text-xl font-black">{kind === "founder" ? "Founders (shown on the homepage and certificates)" : "Judging panel (shown on the homepage)"}</h2>
          <div className="mt-4 space-y-4">
            {people.filter((p) => p.kind === kind).map((p) => (
              <PersonEditor key={p.id} p={p} kind={kind} />
            ))}
            <PersonEditor kind={kind} />
          </div>
        </section>
      ))}
      <section className="pop-card p-6 xl:col-span-2" aria-labelledby="h-acc">
        <h2 id="h-acc" className="text-xl font-black">Judge accounts (who can score)</h2>
        <p className="mt-1 text-sm text-pop-muted">Each judge scores independently at /competition/judge. You score as &ldquo;Organizer&rdquo; with your organizer login.</p>
        <div className="mt-4">
          <JudgeAccounts judges={judges} />
        </div>
      </section>
    </div>
  );
}
