"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

/** Competition header. Shows the right destination for who is signed in. */
export function CompNav({ kind }: { kind: "member" | "judge" | "organizer" | null }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const links = [
    { href: "/competition#format", label: "Format" },
    { href: "/competition#people", label: "Judges" },
    { href: "/competition/results", label: "Results" },
  ];
  const cta =
    kind === "member"
      ? { href: "/competition/team", label: "Team dashboard" }
      : kind === "organizer"
        ? { href: "/competition/organizer", label: "Organizer panel" }
        : kind === "judge"
          ? { href: "/competition/judge", label: "Judging" }
          : { href: "/competition/register", label: "Join the Competition" };
  return (
    <header className="sticky top-0 z-40 border-b border-pop-line/70 bg-pop-cream/90 backdrop-blur-md">
      <div className="page flex h-16 items-center justify-between gap-4 md:h-20">
        <Link href="/competition" className="group flex items-center gap-3" aria-label="Case Competition home">
          <span aria-hidden="true" className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-pop-ink text-white transition-transform duration-500 group-hover:rotate-[-8deg]">
            <span className="font-serif text-xl italic">E</span>
            <span className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full bg-pop-orange ring-2 ring-pop-cream" />
          </span>
          <span className="leading-tight">
            <span className="block text-[0.95rem] font-extrabold tracking-tight">Case Competition</span>
            <span className="block text-[0.7rem] font-medium uppercase tracking-[0.16em] text-pop-muted">by SREI</span>
          </span>
        </Link>
        <nav aria-label="Competition" className="hidden items-center gap-7 md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={`text-sm font-semibold ${path === l.href ? "text-pop-ink" : "text-pop-muted hover:text-pop-ink"}`}>
              {l.label}
            </Link>
          ))}
          <Link href={cta.href} className="pop-btn pop-btn-ink min-h-11 px-5 text-sm">
            {cta.label}
          </Link>
        </nav>
        <button type="button" className="inline-flex h-11 w-11 items-center justify-center rounded-xl md:hidden" aria-expanded={open} aria-controls="comp-menu" onClick={() => setOpen((o) => !o)}>
          <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 8h16M4 16h10" />}
          </svg>
        </button>
      </div>
      {open && (
        <nav id="comp-menu" aria-label="Competition" className="border-t border-pop-line bg-pop-cream md:hidden">
          <ul className="page space-y-1 py-3">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} onClick={() => setOpen(false)} className="block rounded-xl px-3 py-3 font-semibold">
                  {l.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href={cta.href} onClick={() => setOpen(false)} className="pop-btn pop-btn-ink mt-2 w-full justify-center">
                {cta.label}
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
