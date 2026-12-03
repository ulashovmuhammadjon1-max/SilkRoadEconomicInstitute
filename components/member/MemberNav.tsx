"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Glyph, type GlyphName } from "@/components/ornaments/Glyph";

export type NavSection = { title?: string; items: { href: string; label: string; icon: GlyphName }[] };

function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  if (href === "/dashboard/forum" && pathname === "/forum/submit") return true;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** The member area's sidebar links (also used inside the mobile drawer). */
export function MemberNavLinks({ sections, onNavigate }: { sections: NavSection[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  // Only the most specific match is active (so "My submissions" does not also light up "Research Forum").
  const best = sections
    .flatMap((s) => s.items.map((i) => i.href))
    .filter((h) => isActive(pathname, h))
    .sort((a, b) => b.length - a.length)[0];
  return (
    <div className="space-y-7">
      {sections.map((s, i) => (
        <div key={s.title ?? i}>
          {s.title && <p className="px-3 font-mono text-[0.66rem] uppercase tracking-[0.16em] text-cream/65">{s.title}</p>}
          <ul className={s.title ? "mt-2 space-y-0.5" : "space-y-0.5"}>
            {s.items.map((it) => {
              const active = it.href === best;
              return (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-10 items-center gap-3 rounded-md px-3 py-2 text-[0.93rem] transition-colors ${
                      active ? "bg-white/10 text-cream" : "text-cream/75 hover:bg-white/5 hover:text-cream"
                    }`}
                  >
                    <Glyph name={it.icon} size={18} className={active ? "text-turquoise-light" : "text-cream/50"} />
                    {it.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** Menu button and slide-in drawer for the member sidebar on small screens. */
export function MemberDrawer({ sections }: { sections: NavSection[] }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.documentElement.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-controls="member-drawer"
        className="inline-flex h-10 w-10 items-center justify-center rounded-full text-midnight hover:bg-cream-100 lg:hidden"
      >
        <Glyph name="menu" size={22} />
        <span className="sr-only">Open menu</span>
      </button>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-midnight/50" onClick={() => setOpen(false)} />
          <nav id="member-drawer" aria-label="Member" className="on-dark absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col overflow-y-auto bg-midnight px-3 pb-8 pt-4 text-cream shadow-2xl">
            <div className="mb-6 flex items-center justify-between px-3">
              <span className="font-serif text-[1.3rem] tracking-[0.04em]">SREI</span>
              <button type="button" onClick={() => setOpen(false)} className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10">
                <Glyph name="close" size={20} />
                <span className="sr-only">Close menu</span>
              </button>
            </div>
            <MemberNavLinks sections={sections} onNavigate={() => setOpen(false)} />
          </nav>
        </div>
      )}
    </>
  );
}
