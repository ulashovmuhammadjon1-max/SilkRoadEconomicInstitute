"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/competition/organizer", label: "Live control" },
  { href: "/competition/organizer/teams", label: "Teams" },
  { href: "/competition/organizer/cases", label: "Cases" },
  { href: "/competition/organizer/results", label: "Scores & results" },
  { href: "/competition/organizer/people", label: "People & judges" },
  { href: "/competition/organizer/settings", label: "Settings" },
];

export function OrgTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Organizer sections" className="-mx-[var(--margin)] mt-6 overflow-x-auto px-[var(--margin)]">
      <ul className="flex w-max gap-2 rounded-full bg-pop-paper p-1.5 shadow-sm">
        {TABS.map((t) => {
          const on = t.href === "/competition/organizer" ? path === t.href : path.startsWith(t.href);
          return (
            <li key={t.href}>
              <Link href={t.href} aria-current={on ? "page" : undefined} className={`block whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-bold transition-colors ${on ? "bg-pop-ink text-white" : "text-pop-muted hover:text-pop-ink"}`}>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
