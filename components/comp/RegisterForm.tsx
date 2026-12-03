"use client";

import { useState, useTransition } from "react";
import { registerTeam } from "@/app/competition/actions";
import { registerSchema } from "@/lib/comp/schemas";
import { teamColor } from "@/lib/comp/ui";

type V = { teamName: string; grade: string; email: string; member1: string; member2: string; member3: string; leader: "" | "1" | "2" | "3"; website: string };

/** One-screen team registration. No email verification: submitting signs you straight in. */
export function RegisterForm({ spots, defaults }: { spots: number; defaults?: { member1?: string; email?: string } }) {
  const [v, setV] = useState<V>({ teamName: "", grade: "", email: defaults?.email ?? "", member1: defaults?.member1 ?? "", member2: "", member3: "", leader: "", website: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (k: keyof V) => (e: React.ChangeEvent<HTMLInputElement>) => setV((s) => ({ ...s, [k]: e.target.value }));
  const err = (k: string) => (errors[k] ? { "aria-invalid": true as const, "aria-describedby": `${k}-err` } : {});
  const Err = ({ k }: { k: string }) => (errors[k] ? <p id={`${k}-err`} className="mt-1.5 text-sm font-semibold text-pop-coral-ink">{errors[k]}</p> : null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    const parsed = registerSchema.safeParse(v);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const i of parsed.error.issues) errs[String(i.path[0])] ??= i.message;
      setErrors(errs);
      const first = ["teamName", "grade", "email", "member1", "member2", "member3", "leader"].find((k) => errs[k]);
      if (first) document.getElementById(first === "leader" ? "leader-1" : first)?.focus();
      return;
    }
    setErrors({});
    start(async () => {
      const r = await registerTeam({ ...v, leader: v.leader as "1" | "2" | "3" });
      if (r && !r.ok) {
        setErrors(r.errors ?? {});
        setMessage(r.message ?? null);
        if (r.errors?.teamName) document.getElementById("teamName")?.focus();
      }
    });
  }

  const members = [
    { k: "member1" as const, label: "Your full name", hint: "You are member 1" },
    { k: "member2" as const, label: "Team member 2", hint: "Full name" },
    { k: "member3" as const, label: "Team member 3", hint: "Full name" },
  ];

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      <fieldset className="space-y-5">
        <legend className="pop-label mb-1">01 · Your team</legend>
        <div>
          <label htmlFor="teamName" className="mb-1.5 block font-bold">Team name</label>
          <input id="teamName" className="pop-input text-lg font-bold" value={v.teamName} onChange={set("teamName")} maxLength={60} autoComplete="off" {...err("teamName")} />
          <Err k="teamName" />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="grade" className="mb-1.5 block font-bold">Grade</label>
            <input id="grade" className="pop-input" value={v.grade} onChange={set("grade")} placeholder="e.g. 11" maxLength={30} {...err("grade")} />
            <Err k="grade" />
          </div>
          <div>
            <label htmlFor="email" className="mb-1.5 block font-bold">
              Email <span className="font-normal text-pop-muted">(optional)</span>
            </label>
            <input id="email" type="email" autoComplete="email" className="pop-input" value={v.email} onChange={set("email")} {...err("email")} aria-describedby={errors.email ? "email-err" : "email-hint"} />
            <p id="email-hint" className="mt-1.5 text-xs text-pop-muted">Only used if organizers need to reach you. We never send a confirmation.</p>
            <Err k="email" />
          </div>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="pop-label mb-1">02 · Members & leader</legend>
        <p className="text-sm text-pop-muted">Three members per team. Choose who will present to the judges.</p>
        {members.map((m, i) => (
          <div key={m.k} className="flex items-start gap-3">
            <span aria-hidden="true" className="mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-black" style={{ background: teamColor(i * 3) }}>
              {i + 1}
            </span>
            <div className="flex-1">
              <label htmlFor={m.k} className="mb-1.5 block font-bold">
                {m.label}
              </label>
              <input id={m.k} className="pop-input" value={v[m.k]} onChange={set(m.k)} autoComplete={i === 0 ? "name" : "off"} maxLength={80} {...err(m.k)} />
              <Err k={m.k} />
            </div>
          </div>
        ))}
        <div role="radiogroup" aria-labelledby="leader-label" aria-describedby={errors.leader ? "leader-err" : undefined} className="rounded-2xl bg-pop-cream p-4">
          <p id="leader-label" className="font-bold">Team leader</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(["1", "2", "3"] as const).map((n, i) => {
              const name = v[`member${n}` as const].trim() || `Member ${n}`;
              const on = v.leader === n;
              return (
                <label key={n} htmlFor={`leader-${n}`} className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-2 px-4 font-semibold transition-colors ${on ? "border-pop-ink bg-pop-ink text-white" : "border-pop-line bg-pop-paper"}`}>
                  <input id={`leader-${n}`} type="radio" name="leader" value={n} checked={on} onChange={() => setV((s) => ({ ...s, leader: n }))} className="sr-only" />
                  <span aria-hidden="true" className="h-3 w-3 rounded-full" style={{ background: teamColor(i * 3) }} />
                  {name}
                </label>
              );
            })}
          </div>
          <Err k="leader" />
        </div>
      </fieldset>

      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" value={v.website} onChange={set("website")} />

      {message && (
        <p role="alert" className="rounded-2xl bg-pop-coral/15 p-4 font-semibold text-pop-coral-ink">
          {message}
        </p>
      )}
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
        <button type="submit" disabled={pending} className="pop-btn pop-btn-orange text-base">
          {pending ? "Registering…" : "Register & enter dashboard"} <span aria-hidden="true">→</span>
        </button>
        <p className="text-sm text-pop-muted">{spots > 0 ? `${spots} team place${spots === 1 ? "" : "s"} left` : "Waiting list"} · no email confirmation</p>
      </div>
    </form>
  );
}
