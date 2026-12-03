"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { nav } from "@/lib/site";
import { useAccount } from "./useAccount";

export function NavLinks() {
  const pathname = usePathname();
  const signedIn = Boolean(useAccount());
  return (
    <nav aria-label="Main" className="hidden xl:block">
      <ul className="flex items-center gap-7 text-ui">
        {nav.filter((item) => signedIn || !("membersOnly" in item)).map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`group relative inline-block whitespace-nowrap py-2 ${active ? "text-cream" : "text-cream/70 hover:text-cream"}`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 bottom-1 h-px origin-left bg-turquoise transition-transform duration-500 ease-out ${
                    active ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100 group-focus-visible:scale-x-100"
                  }`}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
