import Link from "next/link";
import { AdminTitle, Badge, Empty, Flash, Section, Stat, TableWrap, btnAccent, btnGhost, btnPrimary, fmtDate } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/admin-auth";
import { query } from "@/lib/server/db";
import { getSettings } from "@/lib/server/comp/core";
import { getCriteria, totalMax } from "@/lib/server/comp/criteria";
import { TEAM_STATUS_LABEL, type TeamStatus } from "@/lib/server/comp/membership";
import { decideRegistration, saveRegistrationSettings } from "./actions";

export const metadata = { title: "Case Competition" };

type Row = { id: string; team_code: string | null; name: string; status: TeamStatus; created_at: Date; leader: string | null; members: number; linked: number };

const TONE: Record<TeamStatus, "good" | "warn" | "bad" | "info" | "neutral"> = { registered: "good", pending: "warn", waitlist: "info", rejected: "bad", removed: "neutral" };

export default async function AdminCompetition({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const s = await getSettings();
  const criteria = await getCriteria();
  const rows = await query<Row>(
    `select t.id, t.team_code, t.name, t.status, t.created_at,
       (select full_name from comp_members m where m.team_id = t.id and m.is_leader limit 1) leader,
       (select count(*)::int from comp_members m where m.team_id = t.id) members,
       (select count(*)::int from comp_members m where m.team_id = t.id and m.user_id is not null) linked
     from comp_teams t where t.status <> 'removed'
     order by case t.status when 'pending' then 0 when 'waitlist' then 1 when 'registered' then 2 else 3 end, t.created_at`,
  );
  const count = (st: TeamStatus) => rows.filter((r) => r.status === st).length;

  return (
    <>
      <AdminTitle eyebrow="Events" title="Case Competition">
        <Link href="/competition/organizer" className={btnPrimary}>
          Open the competition control room
        </Link>
        <Link href="/competition" className={btnGhost}>
          Public page
        </Link>
      </AdminTitle>
      <Flash msg={sp.msg} error={sp.error} />

      <div className="mb-10 grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Registered" value={`${count("registered")} / ${s.max_teams}`} />
        <Stat label="Awaiting approval" value={count("pending")} />
        <Stat label="Waiting list" value={count("waitlist")} />
        <Stat label="Competition" value={s.status === "setup" ? "Not started" : s.status} note={s.event_date} />
      </div>

      <Section title="Registration">
        <form action={saveRegistrationSettings} className="flex flex-col gap-3 border border-cream-300 bg-white p-5 sm:flex-row sm:items-center sm:gap-6">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="registration_open" defaultChecked={s.registration_open} className="h-4 w-4" /> Registration open
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="require_approval" defaultChecked={s.require_approval} className="h-4 w-4" /> New teams need approval
          </label>
          <button type="submit" className={btnAccent}>
            Save
          </button>
        </form>
        <p className="mt-2 text-xs text-ink-muted">
          When all {s.max_teams} places are taken, new teams join the waiting list. Without approval, the earliest waiting team moves up automatically when a place frees.
        </p>
      </Section>

      <Section title="Teams">
        {rows.length ? (
          <TableWrap label="Competition teams">
            <thead>
              <tr>
                <th>Team ID</th>
                <th>Team</th>
                <th>Leader</th>
                <th>Members</th>
                <th>Status</th>
                <th>Registered</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id}>
                  <td className="font-mono text-xs">{t.team_code ?? "—"}</td>
                  <td className="font-medium text-navy">{t.name}</td>
                  <td>{t.leader ?? "—"}</td>
                  <td>
                    {t.members} <span className="text-xs text-ink-muted">({t.linked} joined)</span>
                  </td>
                  <td>
                    <Badge tone={TONE[t.status]}>{TEAM_STATUS_LABEL[t.status]}</Badge>
                  </td>
                  <td className="whitespace-nowrap">{fmtDate(t.created_at)}</td>
                  <td>
                    <form action={decideRegistration} className="flex flex-wrap gap-3">
                      <input type="hidden" name="team" value={t.id} />
                      {t.status !== "registered" && (
                        <button name="decision" value="registered" className="text-xs link">
                          Approve
                        </button>
                      )}
                      {t.status !== "waitlist" && t.status !== "registered" && (
                        <button name="decision" value="waitlist" className="text-xs link">
                          Waiting list
                        </button>
                      )}
                      {t.status !== "rejected" && (
                        <button name="decision" value="rejected" className="text-xs text-rust underline">
                          Reject
                        </button>
                      )}
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        ) : (
          <Empty>No teams have registered yet.</Empty>
        )}
      </Section>

      <Section title="Scoring">
        <p className="text-sm text-ink-soft">
          Each case is scored out of <strong>{totalMax(criteria)}</strong>:{" "}
          {criteria
            .filter((c) => c.max > 0)
            .map((c) => `${c.label} (${c.max})`)
            .join(", ")}
          . Change categories and points in the control room under Settings.
        </p>
      </Section>
    </>
  );
}
