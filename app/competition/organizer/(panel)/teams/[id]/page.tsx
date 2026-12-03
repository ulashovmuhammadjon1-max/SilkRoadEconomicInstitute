import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SUBMISSION_FIELDS, WORKSPACE_FIELDS } from "@/lib/comp/ui";
import { query } from "@/lib/server/db";

export const metadata: Metadata = { title: "Organizer · Team work", robots: { index: false } };

export default async function TeamWork({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const t = (await query<{ name: string }>("select name from comp_teams where id = $1", [id]))[0];
  if (!t) notFound();
  const subs = await query<Record<string, string> & { round_number: number; submitted_at: Date; presentation_done: boolean }>("select * from comp_submissions where team_id = $1", [id]);
  const ws = await query<{ round_number: number; fields: Record<string, string> }>("select round_number, fields from comp_workspaces where team_id = $1", [id]);
  return (
    <div>
      <Link href="/competition/organizer/teams" className="text-sm font-bold text-pop-muted">← Teams</Link>
      <h2 className="mt-2 text-3xl font-black">{t.name}</h2>
      <div className="mt-6 space-y-6">
        {[1, 2, 3].map((r) => {
          const s = subs.find((x) => x.round_number === r);
          const w = ws.find((x) => x.round_number === r)?.fields ?? {};
          return (
            <section key={r} className="pop-card p-6" aria-labelledby={`c${r}`}>
              <h3 id={`c${r}`} className="text-xl font-black">Case 0{r}</h3>
              <div className="mt-4 grid gap-6 lg:grid-cols-2">
                <div>
                  <p className="pop-label">Final submission {s ? `· ${s.submitted_at.toLocaleTimeString()}` : ""} {s?.presentation_done ? "· presented" : ""}</p>
                  {s ? (
                    <dl className="mt-3 space-y-3">
                      {SUBMISSION_FIELDS.map((f) => (
                        <div key={f.key}>
                          <dt className="text-sm font-bold">{f.label}</dt>
                          <dd className="whitespace-pre-line text-pop-muted">{s[f.key]}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p className="mt-3 text-pop-muted">Nothing submitted.</p>
                  )}
                </div>
                <div>
                  <p className="pop-label">Workspace</p>
                  <dl className="mt-3 space-y-3">
                    {WORKSPACE_FIELDS.map((f) => (
                      <div key={f.key}>
                        <dt className="text-sm font-bold">{f.label}</dt>
                        <dd className="whitespace-pre-line text-pop-muted">{w[f.key] || "—"}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
