import type { Metadata } from "next";
import { Field, FormAct } from "@/components/comp/org/FormAct";
import { query } from "@/lib/server/db";
import { saveCase } from "../../actions";

export const metadata: Metadata = { title: "Organizer · Cases", robots: { index: false } };

type C = { round_number: number; title: string; summary: string; background: string; indicators: { label: string; value: string }[]; population: string; challenge: string; questions: string[]; instructions: string; judging_notes: string; updated_at: Date };

export default async function CasesPage() {
  const cases = await query<C>("select * from comp_cases order by round_number");
  return (
    <div className="space-y-6">
      <p className="text-pop-muted">Teams see everything except the judging notes. A case becomes visible to teams only when you start its timer.</p>
      {[1, 2, 3].map((n) => {
        const c = cases.find((x) => x.round_number === n);
        return (
          <details key={n} className="pop-card group p-6" open={n === 1}>
            <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3">
              <span>
                <span className="pop-label">Case 0{n}</span>
                <span className="block text-xl font-black">{c?.title ?? "Untitled"}</span>
              </span>
              <span className="text-sm font-semibold text-pop-muted">{c ? `Saved ${c.updated_at.toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}` : "Empty"} · Edit ▾</span>
            </summary>
            <FormAct action={saveCase} submit={`Save Case 0${n}`} className="mt-6">
              <input type="hidden" name="round" value={n} />
              <div className="grid gap-4 lg:grid-cols-2">
                <Field label="Title" name="title" defaultValue={c?.title} required maxLength={160} />
                <Field label="One-line summary" name="summary" defaultValue={c?.summary} maxLength={400} />
                <div className="lg:col-span-2"><Field label="Background" name="background" defaultValue={c?.background} textarea rows={6} /></div>
                <Field label="Key indicators" name="indicators" textarea rows={6} hint="One per line: Label | Value" defaultValue={c?.indicators.map((i) => `${i.label} | ${i.value}`).join("\n")} />
                <Field label="Guiding questions" name="questions" textarea rows={6} hint="One per line" defaultValue={c?.questions.join("\n")} />
                <Field label="Who is affected" name="population" defaultValue={c?.population} textarea />
                <Field label="The challenge" name="challenge" defaultValue={c?.challenge} textarea />
                <Field label="Instructions for teams" name="instructions" defaultValue={c?.instructions} textarea />
                <Field label="Judging notes (private)" name="judging_notes" defaultValue={c?.judging_notes} textarea hint="Visible to judges and organizers only." />
              </div>
            </FormAct>
          </details>
        );
      })}
    </div>
  );
}
