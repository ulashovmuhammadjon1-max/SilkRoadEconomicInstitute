"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAccount, useAdminLink } from "./useAccount";
import { NotificationBell } from "./NotificationBell";

const MENU = [
  { href: "/dashboard", label: "My dashboard" },
  { href: "/account/settings", label: "Account settings" },
  { href: "/notifications", label: "Notifications" },
  { href: "/saved", label: "Saved articles" },
] as const;

/**
 * "Sign in" link, or the notification bell and an initials menu.
 * No personal details are shown in the header itself.
 */
export function HeaderAccount({ tone = "dark" }: { tone?: "dark" | "light" } = {}) {
  const user = useAccount();
  const adminHref = useAdminLink(Boolean(user));
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("click", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", close);
    };
  }, [open]);

  const initials = (user?.name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]!.toUpperCase()).join("");

  return (
    <div className="flex h-11 items-center justify-end gap-1 sm:min-w-[5.5rem]">
      {user === undefined ? null : user === null ? (
        <Link href="/signin" className="hidden whitespace-nowrap rounded-full sm:inline-flex border border-white/25 px-4 py-2 text-sm text-cream hover:border-turquoise hover:text-turquoise-light">
          Sign in
        </Link>
      ) : (
        <>
          <NotificationBell tone={tone} />
          <div ref={ref} className="relative">
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-haspopup="menu"
              aria-controls="account-menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-turquoise font-mono text-sm text-midnight"
            >
              <span aria-hidden="true">{initials}</span>
              <span className="sr-only">Account menu</span>
            </button>
            {open && (
              <div id="account-menu" role="menu" className="absolute right-0 top-12 z-50 w-56 border border-white/10 bg-midnight py-2 text-cream shadow-2xl">
                {MENU.map((m) => (
                  <Link key={m.href} role="menuitem" href={m.href} onClick={() => setOpen(false)} className="block px-4 py-2.5 text-sm hover:bg-white/5 focus-visible:bg-white/5">
                    {m.label}
                  </Link>
                ))}
                {adminHref && (
                  <>
                    <div className="my-1 border-t border-white/10" />
                    <Link role="menuitem" href={adminHref} onClick={() => setOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm text-turquoise-light hover:bg-white/5 focus-visible:bg-white/5">
                      Admin dashboard
                    </Link>
                  </>
                )}
                <div className="my-1 border-t border-white/10" />
                <button
                  role="menuitem"
                  type="button"
                  onClick={async () => {
                    setOpen(false);
                    await fetch("/api/member-auth/sign-out", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: "{}" });
                    window.location.assign("/");
                  }}
                  className="block w-full px-4 py-2.5 text-left text-sm hover:bg-white/5"
                >
                  Sign out
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
