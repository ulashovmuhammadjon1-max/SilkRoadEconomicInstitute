"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

const LINKS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/admins", label: "Administrators" },
  { href: "/admin/content?kind=article", label: "Articles" },
  { href: "/admin/content?kind=paper", label: "Working Papers" },
  { href: "/admin/content?kind=brief", label: "Weekly Briefs" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/forum", label: "Research Forum" },
  { href: "/admin/competition", label: "Case Competition" },
  { href: "/admin/announcements", label: "Announcements" },
  { href: "/admin/settings", label: "Platform settings" },
  { href: "/admin/activity", label: "Activity log" },
];

function isActive(href: string, path: string, kind: string | null) {
  const [base, q] = href.split("?");
  if (base === "/admin") return path === "/admin";
  if (q) {
    const k = new URLSearchParams(q).get("kind");
    return path.startsWith("/admin/content") && (kind ?? "article") === k;
  }
  return path === base || path.startsWith(`${base}/`);
}

export function AdminSidebar({ endSession }: { endSession: () => Promise<void> }) {
  const path = usePathname();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  const [contentKind, setContentKind] = useState<string | null>(params.get("kind"));
  useEffect(() => {
    setOpen(false);
    setContentKind(params.get("kind"));
  }, [path, params]);

  return (
    <aside className="bg-midnight text-cream md:sticky md:top-0 md:h-screen md:w-64 md:shrink-0 md:overflow-y-auto">
      <div className="flex items-center justify-between px-5 py-4 md:block md:py-7">
        <Link href="/admin" className="block">
          <span className="block font-serif text-2xl leading-none">SREI</span>
          <span className="mt-1 block font-mono text-[0.68rem] uppercase tracking-[0.14em] text-turquoise-light">Admin dashboard</span>
        </Link>
        <button
          type="button"
          className="inline-flex min-h-10 items-center rounded-full border border-white/30 px-4 text-sm md:hidden"
          aria-expanded={open}
          aria-controls="admin-nav"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Close" : "Menu"}
        </button>
      </div>
      <nav id="admin-nav" aria-label="Admin" className={`${open ? "block" : "hidden"} border-t border-white/10 pb-6 md:block md:border-0`}>
        <ul className="px-3">
          {LINKS.map((l) => {
            const active = isActive(l.href, path, contentKind);
            return (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-10 items-center border-l-2 px-3 text-sm transition-colors ${
                    active ? "border-gold bg-white/[0.06] text-white" : "border-transparent text-cream/75 hover:bg-white/[0.04] hover:text-white"
                  }`}
                >
                  {l.label}
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="mt-6 space-y-2 border-t border-white/10 px-6 pt-5 text-sm">
          <Link href="/" className="block text-cream/75 hover:text-white">
            ← Back to site
          </Link>
          <form action={endSession}>
            <button type="submit" className="text-coral-light hover:text-white">
              End admin session
            </button>
          </form>
        </div>
      </nav>
    </aside>
  );
}
