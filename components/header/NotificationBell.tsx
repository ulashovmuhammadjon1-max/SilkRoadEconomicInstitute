"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Glyph } from "../ornaments/Glyph";

type Item = { id: number; title: string; body: string; link: string; read_at: string | null; created_at: string };

const when = (iso: string) => {
  const d = (Date.now() - new Date(iso).getTime()) / 1000;
  if (d < 60) return "just now";
  if (d < 3600) return `${Math.floor(d / 60)} min ago`;
  if (d < 86400) return `${Math.floor(d / 3600)} h ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

/** Bell with an unread dot; the panel lists the latest notifications with deep links. */
export function NotificationBell({ tone = "dark" }: { tone?: "dark" | "light" } = {}) {
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<Item[] | null>(null);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const load = useCallback(async (full: boolean) => {
    const r = await fetch(`/api/me/notifications${full ? "" : "?summary=1"}`, { credentials: "same-origin" }).catch(() => null);
    if (!r?.ok) return;
    const d = await r.json();
    setUnread(d.unread ?? 0);
    if (full) setItems(d.items ?? []);
  }, []);

  useEffect(() => {
    load(false);
    const t = setInterval(() => document.visibilityState === "visible" && load(false), 60_000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    if (!open) return;
    load(true);
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("click", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", close);
    };
  }, [open, load]);

  const mark = async (id: number | "all") => {
    const r = await fetch("/api/me/notifications", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id }),
    }).catch(() => null);
    if (r?.ok) setUnread((await r.json()).unread ?? 0);
    setItems((list) => list?.map((n) => (id === "all" || n.id === id ? { ...n, read_at: n.read_at ?? new Date().toISOString() } : n)) ?? null);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="notification-panel"
        className={`relative inline-flex h-10 w-10 items-center justify-center ${tone === "light" ? "rounded-full text-midnight/75 hover:bg-cream-100 hover:text-midnight" : "text-cream/80 hover:text-cream"}`}
      >
        <Glyph name="bell" size={22} />
        {unread > 0 && <span data-testid="unread-dot" className={`absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-coral ring-2 ${tone === "light" ? "ring-white" : "ring-midnight"}`} />}
        <span className="sr-only">{unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}</span>
      </button>
      {open && (
        <div id="notification-panel" className="absolute right-0 top-12 z-50 w-[min(22rem,calc(100vw-2rem))] border border-white/10 bg-midnight text-cream shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <p className="font-mono text-label uppercase text-turquoise-light">Notifications</p>
            {unread > 0 && (
              <button type="button" onClick={() => mark("all")} className="text-xs text-cream/70 underline underline-offset-4 hover:text-cream">
                Mark all read
              </button>
            )}
          </div>
          <ul className="max-h-96 overflow-y-auto">
            {items === null ? (
              <li className="px-4 py-6 text-sm text-cream/60">Loading…</li>
            ) : items.length === 0 ? (
              <li className="px-4 py-6 text-sm text-cream/70">No notifications yet. Announcements, deadlines and updates on your submissions will appear here.</li>
            ) : (
              items.map((n) => (
                <li key={n.id} className="border-b border-white/5 last:border-0">
                  <Link
                    href={n.link || "/notifications"}
                    onClick={() => {
                      if (!n.read_at) mark(n.id);
                      setOpen(false);
                    }}
                    className="flex gap-3 px-4 py-3 hover:bg-white/5"
                  >
                    <span aria-hidden="true" className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read_at ? "bg-transparent" : "bg-coral"}`} />
                    <span className="min-w-0">
                      <span className="block text-sm text-cream">{n.title}</span>
                      {n.body && <span className="mt-0.5 line-clamp-2 block text-xs text-cream/60">{n.body}</span>}
                      <span className="mt-1 block font-mono text-[0.65rem] uppercase tracking-wider text-cream/50" suppressHydrationWarning>
                        {when(n.created_at)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))
            )}
          </ul>
          <Link href="/notifications" onClick={() => setOpen(false)} className="block border-t border-white/10 px-4 py-3 text-center text-sm text-turquoise-light hover:bg-white/5">
            View all notifications
          </Link>
        </div>
      )}
    </div>
  );
}
