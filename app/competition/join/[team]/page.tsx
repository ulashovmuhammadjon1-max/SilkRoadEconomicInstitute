import { requireSiteAccount } from "@/lib/server/comp/gate";
import type { Metadata } from "next";
import { JoinPicker } from "@/components/comp/JoinPicker";
import { query } from "@/lib/server/db";
import { compEnabled } from "@/lib/server/comp/core";

export const metadata: Metadata = { title: "Join your team", robots: { index: false } };

/** Teammates' invite page: the link contains a secret key; only the three registered names can be chosen. */
export default async function JoinPage({ params, searchParams }: { params: Promise<{ team: string }>; searchParams: Promise<{ k?: string }> }) {
  const { team } = await params;
  const { k = "" } = await searchParams;
  await requireSiteAccount(`/competition/join/${encodeURIComponent(team)}?k=${encodeURIComponent(k)}`);
  const ok = compEnabled() && /^[0-9a-f-]{36}$/.test(team) && k.length > 10;
  const t = ok ? (await query<{ name: string }>("select name from comp_teams where id = $1 and join_key = $2 and status in ('registered','pending','waitlist')", [team, k]))[0] : undefined;
  if (!t) {
    return (
      <section className="page py-24">
        <h1 className="text-4xl font-black">This invite link doesn&rsquo;t work</h1>
        <p className="mt-4 max-w-lg text-pop-muted">Ask your team leader to copy the invite link again from the team dashboard.</p>
      </section>
    );
  }
  const members = (await query<{ id: string; full_name: string; is_leader: boolean }>("select id, full_name, is_leader from comp_members where team_id = $1 order by position", [team])).map((m) => ({
    id: m.id,
    name: m.full_name,
    leader: m.is_leader,
  }));
  return (
    <section className="page grid-12 gap-y-8 py-14 md:py-24">
      <div className="col-span-12 lg:col-span-5">
        <p className="pop-label !text-pop-teal-ink">Team invite</p>
        <h1 className="mt-3 text-5xl font-black leading-[0.95] tracking-tight">
          Join <span className="font-serif font-normal italic">{t.name}</span>
        </h1>
        <p className="mt-5 text-lg text-pop-muted">Tap your own name to open your team&rsquo;s dashboard on this device.</p>
      </div>
      <div className="pop-card col-span-12 p-6 md:p-8 lg:col-span-6 lg:col-start-7">
        <JoinPicker teamId={team} joinKey={k} members={members} />
      </div>
    </section>
  );
}
