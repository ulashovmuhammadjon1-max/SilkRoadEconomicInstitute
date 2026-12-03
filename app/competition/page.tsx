import Link from "next/link";
import { notFound } from "next/navigation";
import { features } from "@/lib/features";
import { getUser } from "@/lib/server/session";
import { getCriteria, totalMax } from "@/lib/server/comp/criteria";
import { getMyTeamForUser, TEAM_STATUS_LABEL } from "@/lib/server/comp/membership";
import type { CSSProperties } from "react";
import { query } from "@/lib/server/db";
import { compEnabled, getRounds, getSettings } from "@/lib/server/comp/core";
import { teamColor } from "@/lib/comp/ui";
import { getTeam } from "@/lib/content";

type ShownPerson = { id: string; kind: string; name: string; title: string; photo: string | null };

type Person = { id: string; kind: "founder" | "judge"; name: string; title: string; photo_id: string | null };

export default async function CompetitionHome() {
  if (!features.accounts) notFound();
  const user = await getUser();
  const enabled = compEnabled();
  const settings = enabled ? await getSettings() : null;
  const maxTeams = settings?.max_teams ?? 10;
  const minutes = Math.round((settings?.discussion_seconds ?? 600) / 60);
  const teamsRegistered = enabled ? Number((await query<{ c: string }>("select count(*) c from comp_teams where status='registered'"))[0].c) : 0;
  const siteFounder = getTeam()[0];
  const people = enabled ? await query<Person>("select id, kind, name, title, photo_id from comp_people order by kind, sort, created_at") : [];
  const regOpen = enabled && settings!.registration_open;
  const spots = Math.max(0, maxTeams - teamsRegistered);
  const open = regOpen;
  const mine = user && enabled ? await getMyTeamForUser(user.id) : null;
  const criteria = enabled ? await getCriteria() : [];
  const caseMax = totalMax(criteria);
  const rounds = enabled ? await getRounds(settings!) : [];
  const signed = enabled ? Number((await query<{ c: string }>("select count(*) c from comp_people where kind = 'founder' and signature_id is not null"))[0].c) > 0 : false;
  const notices = enabled
    ? await query<{ id: number; title: string; body: string; link: string }>(
        "select id, title, body, link from site_announcements where active and placement in ('competition','all') order by created_at desc limit 4",
      ).catch(() => [])
    : [];
  const status = !settings
    ? "Registration opens soon"
    : settings.results_published
      ? "Completed · results published"
      : settings.status === "ended" || (rounds.length > 0 && rounds.every((r) => r.stage === "completed"))
        ? "Completed"
        : settings.status === "live" || settings.status === "paused"
          ? "In progress"
          : !settings.registration_open
            ? "Registration closed"
            : spots === 0
              ? "Full · waiting list open"
              : "Registration open";
  const cta = mine
    ? { href: "/competition/team", label: "Go to my team" }
    : user
      ? { href: "/competition/register", label: spots === 0 ? "Join the waiting list" : "Register your team" }
      : { href: "/signup?next=/competition/register", label: "Create an account to register" };

  const stats = [
    { n: maxTeams, label: "Teams", color: "bg-pop-orange" },
    { n: maxTeams * 3, label: "Participants", color: "bg-pop-teal" },
    { n: 3, label: "Economic cases", color: "bg-pop-yellow" },
    { n: minutes, label: "Minutes per case", color: "bg-pop-coral" },
  ];

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute -left-24 top-24 h-72 w-72 rounded-full bg-pop-yellow/40 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 top-0 h-96 w-96 rounded-full bg-pop-teal/25 blur-3xl" />
        <div className="page relative grid-12 items-center gap-y-12 py-14 md:py-20 lg:py-24">
          <div className="col-span-12 lg:col-span-7">
            <p className="pop-in pop-chip bg-pop-ink text-white">
              <span className="h-2 w-2 rounded-full bg-pop-orange" /> {settings?.name ?? "Economics Case Competition"}
            </p>
            <h1 className="pop-in mt-6 text-[clamp(3rem,7.5vw,6.6rem)] font-black leading-[0.92] tracking-[-0.04em]" style={{ "--d": "80ms" } as CSSProperties}>
              Think <span className="font-serif font-normal italic text-pop-orange-ink">beyond</span>
              <br />
              the problem.
            </h1>
            <p className="pop-in mt-6 max-w-xl text-lg leading-relaxed text-pop-muted md:text-xl" style={{ "--d": "180ms" } as CSSProperties}>
              Three economic challenges. Ten competing teams. One opportunity to turn ideas into impactful policy solutions.
            </p>
            <div className="pop-in mt-9 flex flex-col gap-4 sm:flex-row" style={{ "--d": "260ms" } as CSSProperties}>
              {open || mine ? (
                <Link href={cta.href} className="pop-btn pop-btn-orange justify-center text-base">
                  {cta.label} <span aria-hidden="true">→</span>
                </Link>
              ) : (
                <span className="pop-btn justify-center bg-pop-line text-pop-ink">{status}</span>
              )}
              <a href="#format" className="pop-btn pop-btn-ghost justify-center">
                Explore the Competition
              </a>
            </div>
            <p className="pop-in mt-6 text-sm font-semibold text-pop-muted" style={{ "--d": "320ms" } as CSSProperties}>
              <span data-testid="comp-status" className="mr-2 rounded-full bg-pop-ink px-3 py-1 text-white">{status}</span>
              {enabled ? `${spots} of ${maxTeams} team places left · ${settings!.event_date}` : "Registration takes less than a minute."}
            </p>
            {settings?.results_published && (
              <Link href="/competition/results" className="mt-3 inline-block text-sm font-bold underline underline-offset-4">
                See the results →
              </Link>
            )}
            {mine && (
              <p className="mt-3 text-sm font-semibold">
                Your team: {mine.name} <span className="font-mono">{mine.teamCode}</span> · {TEAM_STATUS_LABEL[mine.status]}
              </p>
            )}
            {!user && <p className="mt-3 text-sm text-pop-muted">Registration needs a free SREI account. Already have one? <Link href="/signin?next=/competition/register" className="font-semibold underline underline-offset-4">Sign in</Link>.</p>}
          </div>

          {/* Hero collage */}
          <div className="relative col-span-12 h-[420px] lg:col-span-5" aria-hidden="true">
            <div className="float-y pop-card absolute left-2 top-4 w-64 p-5 sm:left-10" style={{ "--r": "-4deg" } as CSSProperties}>
              <p className="pop-label">Case 01</p>
              <p className="mt-2 text-lg font-extrabold leading-tight">How should a country respond when remittances fall?</p>
              <div className="mt-4 flex gap-1.5">
                {[38, 54, 30, 62, 46].map((h, i) => (
                  <span key={i} className="w-6 rounded-md bg-pop-teal" style={{ height: h, opacity: 0.4 + i * 0.12 }} />
                ))}
              </div>
            </div>
            <div className="float-y absolute right-0 top-28 w-48 rounded-[28px] bg-pop-ink p-5 text-white shadow-2xl sm:right-6" style={{ "--r": "5deg", "--d": "-2s" } as CSSProperties}>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-pop-yellow">Discussion</p>
              <p className="mt-1 font-mono text-5xl font-bold tabular-nums">10:00</p>
              <div className="mt-3 h-2 rounded-full bg-white/15">
                <div className="h-full w-2/3 rounded-full bg-pop-orange" />
              </div>
            </div>
            <div className="float-y pop-card absolute bottom-6 left-0 w-72 p-5 sm:left-4" style={{ "--r": "2deg", "--d": "-4s" } as CSSProperties}>
              <p className="pop-label">Your team</p>
              <div className="mt-3 flex -space-x-2">
                {["A", "B", "C"].map((x, i) => (
                  <span key={x} className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-white text-sm font-black" style={{ background: teamColor(i * 2) }}>
                    {x}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-sm font-semibold">Policy: targeted support + savings scheme</p>
            </div>
            <span className="float-y absolute right-10 top-0 rounded-full bg-pop-yellow px-4 py-2 text-sm font-black" style={{ "--r": "-8deg", "--d": "-1s" } as CSSProperties}>
              Leader presents ✦
            </span>
          </div>
        </div>
      </section>

      {/* FORMAT */}
      <section id="format" aria-labelledby="format-title" className="bg-pop-ink py-20 text-white lg:py-28">
        <div className="page">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-pop-yellow">The format</p>
          <h2 id="format-title" className="mt-3 max-w-2xl text-4xl font-black leading-tight tracking-tight md:text-5xl">
            A fast, focused competition in <span className="font-serif font-normal italic text-pop-orange">three rounds.</span>
          </h2>
          <ul className="mt-12 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {stats.map((s, i) => (
              <li key={s.label} className="rounded-[28px] bg-white/[0.06] p-6" data-reveal="up" style={{ "--d": `${i * 90}ms` } as CSSProperties}>
                <span className={`inline-block h-3 w-10 rounded-full ${s.color}`} aria-hidden="true" />
                <p className="mt-6 text-6xl font-black tabular-nums tracking-tight">{s.n}</p>
                <p className="mt-1 font-semibold text-white/75">{s.label}</p>
              </li>
            ))}
          </ul>

          <ol className="mt-16 grid gap-6 lg:grid-cols-3">
            {[
              { no: "01", t: "Analyze", d: "Receive an economic challenge and understand the underlying problem.", c: "#FFC83D", art: <ArtAnalyze /> },
              { no: "02", t: "Develop", d: "Work with your team to develop a practical economic or policy solution.", c: "#14B8A6", art: <ArtDevelop /> },
              { no: "03", t: "Present", d: "Your team leader presents your recommendations to the judging panel.", c: "#FF7A1A", art: <ArtPresent /> },
            ].map((s, i) => (
              <li key={s.no} className="group rounded-[32px] bg-pop-cream p-7 text-pop-ink transition-transform duration-500 hover:-translate-y-1.5" data-reveal="rise" style={{ "--d": `${i * 120}ms` } as CSSProperties}>
                <div className="flex items-center justify-between">
                  <span className="pop-chip text-pop-ink" style={{ background: s.c }}>
                    Step {s.no}
                  </span>
                  <span className="text-sm font-bold text-pop-muted">{i < 2 ? "→" : "★"}</span>
                </div>
                <div className="mt-6 h-36">{s.art}</div>
                <h3 className="mt-6 text-3xl font-black uppercase tracking-tight">{s.t}</h3>
                <p className="mt-2 text-pop-muted">{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* EXPECT */}
      <section aria-labelledby="expect-title" className="py-20 lg:py-28">
        <div className="page grid-12 gap-y-10">
          <div className="col-span-12 lg:col-span-5">
            <p className="pop-label !text-pop-orange-ink">What to expect</p>
            <h2 id="expect-title" className="mt-3 text-4xl font-black leading-tight tracking-tight md:text-5xl">
              Real problems. <span className="font-serif font-normal italic">Real</span> skills.
            </h2>
            <p className="mt-5 text-lg text-pop-muted">Each case is a short, realistic economic problem. There is no single right answer: judges reward clear thinking, sound reasoning and practical ideas.</p>
          </div>
          <ul className="col-span-12 grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {[
              { t: "Analytical thinking", d: "Separate symptoms from causes and decide what matters most.", c: "#FFC83D", i: "M4 19h16M7 15l3-4 3 2 5-7" },
              { t: "Teamwork", d: "Three minds, one workspace, ten minutes. Divide, debate, decide.", c: "#14B8A6", i: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 20c.6-3 2.6-5 5-5s4.4 2 5 5M11 20c.6-3 2.6-5 5-5s4.4 2 5 5" },
              { t: "Economic reasoning", d: "Use incentives, trade-offs and evidence to justify every proposal.", c: "#FF6B5B", i: "M12 3v18M5 7h14M7 7l-3 7h6L7 7ZM17 7l-3 7h6l-3-7Z" },
              { t: "Public speaking", d: "Your leader presents to economics judges and answers their questions.", c: "#A594FF", i: "M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3ZM6 11a6 6 0 0 0 12 0M12 17v4" },
            ].map((x, i) => (
              <li key={x.t} className="pop-card p-6" data-reveal="up" style={{ "--d": `${i * 80}ms` } as CSSProperties}>
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl" style={{ background: x.c }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#1E1A4D" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={x.i} />
                  </svg>
                </span>
                <h3 className="mt-5 text-xl font-extrabold">{x.t}</h3>
                <p className="mt-2 text-pop-muted">{x.d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {notices.length > 0 && (
        <section aria-labelledby="notices-title" className="py-12">
          <div className="page">
            <h2 id="notices-title" className="pop-label !text-pop-orange-ink">Announcements</h2>
            <ul className="mt-4 grid gap-4 md:grid-cols-2">
              {notices.map((n) => (
                <li key={n.id} className="pop-card p-5">
                  <p className="text-lg font-extrabold">{n.title}</p>
                  {n.body && <p className="mt-1 text-pop-muted">{n.body}</p>}
                  {n.link && <Link href={n.link} className="mt-2 inline-block text-sm font-semibold underline underline-offset-4">Read more</Link>}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* RULES, ELIGIBILITY, JUDGING */}
      <section id="rules" aria-labelledby="rules-title" className="py-20 lg:py-28">
        <div className="page grid gap-6 lg:grid-cols-3">
          <div className="pop-card p-7">
            <h2 id="rules-title" className="text-2xl font-black">Who can take part</h2>
            <ul className="mt-4 space-y-2 text-pop-muted">
              <li>High school and university students from any country.</li>
              <li>Teams of exactly three. One person registers the whole team and chooses a team leader.</li>
              <li>Every participant needs a free SREI account to open the team page.</li>
              <li>Up to {maxTeams} teams. When places are full, new teams join a waiting list.</li>
            </ul>
          </div>
          <div className="pop-card p-7">
            <h2 className="text-2xl font-black">How it works</h2>
            <ul className="mt-4 space-y-2 text-pop-muted">
              <li>Three economic cases, solved one after another.</li>
              <li>{minutes} minutes of team discussion per case, in a shared online workspace. The timer is run by the organizers.</li>
              <li>The team leader submits the written recommendation and presents it to the judges.</li>
              <li>On the day, the organizers announce a competition code that lets your team in.</li>
              <li>{signed ? "Every participant receives a certificate signed by the founder." : "Every participant receives a certificate from the institute."}</li>
            </ul>
          </div>
          <div className="pop-card p-7">
            <h2 className="text-2xl font-black">Judging criteria</h2>
            {criteria.length > 0 ? (
              <>
                <ul className="mt-4 space-y-2" data-testid="criteria-list">
                  {criteria
                    .filter((c) => c.max > 0)
                    .map((c) => (
                      <li key={c.key} className="flex justify-between gap-4">
                        <span className="text-pop-muted">{c.label}</span>
                        <span className="font-mono font-bold">{c.max}</span>
                      </li>
                    ))}
                </ul>
                <p className="mt-4 text-sm text-pop-muted">Each case is scored out of {caseMax}. A case&rsquo;s score is the average of the judges&rsquo; scores; the overall score is the sum of the three cases.</p>
              </>
            ) : (
              <p className="mt-4 text-pop-muted">The judging criteria are published here before registration opens.</p>
            )}
          </div>
        </div>
        <div className="page mt-12">
          <h2 className="text-3xl font-black tracking-tight">Questions</h2>
          <dl className="mt-6 grid gap-4 md:grid-cols-2">
            {[
              { q: "Do we need to prepare anything?", a: "No preparation is needed. The cases are new and are shown only on the day. Basic economics and clear thinking are enough." },
              { q: "Does it cost anything?", a: "No. The competition is free." },
              { q: "When is it?", a: `${settings?.event_date ?? "The date is announced here"}. The exact schedule is shared with registered teams through announcements and notifications.` },
              { q: "Can we change team members later?", a: "Contact the organizers before the competition. Each person can be in one team only." },
              { q: "How do my teammates join?", a: "After registering, your team page shows a private invite link. Each teammate opens it, signs in to their own SREI account and chooses their name." },
              { q: "What if registration is full?", a: "You can still register: your team goes onto the waiting list and is notified if a place becomes free." },
            ].map((f) => (
              <div key={f.q} className="pop-card p-6">
                <dt className="font-extrabold">{f.q}</dt>
                <dd className="mt-2 text-pop-muted">{f.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* PEOPLE */}
      <section id="people" aria-labelledby="people-title" className="bg-pop-paper py-20 lg:py-28">
        <div className="page">
          <p className="pop-label !text-pop-teal-ink">The people behind it</p>
          <h2 id="people-title" className="mt-3 text-4xl font-black tracking-tight md:text-5xl">
            Founders <span className="font-serif font-normal italic">&</span> judges
          </h2>
          {(["founder", "judge"] as const).map((kind) => {
            const list: ShownPerson[] = people.filter((p) => p.kind === kind).map((p) => ({ ...p, photo: p.photo_id ? `/api/competition/images/${p.photo_id}` : null }));
            if (kind === "founder" && list.length === 0 && siteFounder) list.push({ id: "founder", kind, name: siteFounder.name, title: "Founder and Organizer", photo: siteFounder.photo || null });
            if (list.length === 0) {
              return kind === "judge" ? (
                <p key={kind} className="mt-10 max-w-xl text-pop-muted">
                  Every solution is scored independently by a panel of economics judges, using the published criteria. The panel is introduced at the opening of the competition.
                </p>
              ) : null;
            }
            return (
              <div key={kind} className="mt-10">
                <h3 className="pop-label">{kind === "founder" ? (list.length > 1 ? "Founders" : "Founder and Organizer") : "Judging panel"}</h3>
                <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {list.map((p, i) => (
                    <li key={p.id} className="pop-card overflow-hidden" data-reveal="up" style={{ "--d": `${i * 80}ms` } as CSSProperties}>
                      <div className="aspect-[4/5] overflow-hidden" style={{ background: teamColor(i + (kind === "judge" ? 3 : 0)) }}>
                        {p.photo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.photo} alt={`Photo of ${p.name}`} className="h-full w-full object-cover object-[50%_25%]" loading="lazy" />
                        ) : (
                          <div className="flex h-full items-center justify-center text-6xl font-black text-pop-ink/70" aria-hidden="true">
                            {p.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("")}
                          </div>
                        )}
                      </div>
                      <div className="p-5">
                        <p className="text-lg font-extrabold">{p.name}</p>
                        {p.title && <p className="text-sm text-pop-muted">{p.title}</p>}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="py-20 lg:py-28">
        <div className="page">
          <div className="relative overflow-hidden rounded-[40px] bg-pop-orange px-7 py-14 text-pop-ink md:px-14" data-reveal="rise">
            <div aria-hidden="true" className="absolute -right-10 -top-10 h-56 w-56 rounded-full bg-pop-yellow" />
            <div aria-hidden="true" className="absolute -bottom-16 right-32 h-40 w-40 rounded-full bg-pop-coral" />
            <div className="relative max-w-2xl">
              <h2 className="text-4xl font-black leading-[1] tracking-tight md:text-6xl">Got two teammates? You&rsquo;re ready.</h2>
              <p className="mt-5 text-lg font-medium">Register your team of three in under a minute. No emails to confirm.</p>
              {open || mine ? (
                <Link href={cta.href} className="pop-btn pop-btn-ink mt-8">
                  {cta.label} <span aria-hidden="true">→</span>
                </Link>
              ) : (
                <p className="mt-8 inline-flex rounded-full bg-pop-ink px-6 py-3 font-bold text-white">{status}</p>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function ArtAnalyze() {
  return (
    <svg viewBox="0 0 220 140" className="h-full w-full" fill="none" aria-hidden="true">
      <rect x="20" y="16" width="120" height="108" rx="14" fill="#fff" stroke="#1E1A4D" strokeWidth="2" />
      <path d="M38 44h70M38 60h84M38 76h56" stroke="#1E1A4D" strokeOpacity=".35" strokeWidth="6" strokeLinecap="round" />
      <circle cx="150" cy="82" r="30" fill="#FFC83D" stroke="#1E1A4D" strokeWidth="2" />
      <path d="M172 104l22 22" stroke="#1E1A4D" strokeWidth="6" strokeLinecap="round" />
      <path d="M138 84l8 8 16-18" stroke="#1E1A4D" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function ArtDevelop() {
  return (
    <svg viewBox="0 0 220 140" className="h-full w-full" fill="none" aria-hidden="true">
      <circle cx="60" cy="56" r="22" fill="#14B8A6" stroke="#1E1A4D" strokeWidth="2" />
      <circle cx="110" cy="40" r="22" fill="#FF6B5B" stroke="#1E1A4D" strokeWidth="2" />
      <circle cx="160" cy="56" r="22" fill="#FFC83D" stroke="#1E1A4D" strokeWidth="2" />
      <rect x="30" y="92" width="160" height="34" rx="12" fill="#fff" stroke="#1E1A4D" strokeWidth="2" />
      <path d="M48 109h60" stroke="#1E1A4D" strokeOpacity=".4" strokeWidth="6" strokeLinecap="round" />
      <path d="M60 78v14M110 62v30M160 78v14" stroke="#1E1A4D" strokeWidth="2" strokeDasharray="3 4" />
    </svg>
  );
}
function ArtPresent() {
  return (
    <svg viewBox="0 0 220 140" className="h-full w-full" fill="none" aria-hidden="true">
      <rect x="70" y="12" width="130" height="78" rx="12" fill="#1E1A4D" />
      <path d="M90 70l26-22 20 12 34-28" stroke="#FFC83D" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="40" cy="60" r="16" fill="#FF7A1A" stroke="#1E1A4D" strokeWidth="2" />
      <path d="M16 128c2-22 12-36 24-36s22 14 24 36" fill="#FF7A1A" stroke="#1E1A4D" strokeWidth="2" />
      <path d="M58 92l20-16" stroke="#1E1A4D" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
