"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Glyph } from "../ornaments/Glyph";

/** Bookmark toggle for articles, papers and briefs. Visitors are invited to sign in. */
export function SaveButton({ kind, slug, className = "" }: { kind: "article" | "paper" | "brief"; slug: string; className?: string }) {
  const [state, setState] = useState<{ signedIn: boolean; saved: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    fetch(`/api/me/saved?kind=${kind}&slug=${encodeURIComponent(slug)}`, { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : { signedIn: false, saved: false }))
      .then((d) => live && setState(d))
      .catch(() => live && setState({ signedIn: false, saved: false }));
    return () => {
      live = false;
    };
  }, [kind, slug]);

  const base = `inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm transition-colors ${className}`;
  if (state === null) return <span className={`${base} invisible`} aria-hidden="true"><Glyph name="bookmark" size={18} />Save</span>;
  if (!state.signedIn) {
    return (
      <Link href={`/signin?next=${encodeURIComponent(typeof window === "undefined" ? "/" : window.location.pathname)}`} className={`${base} border-current/30 hover:border-turquoise`}>
        <Glyph name="bookmark" size={18} />
        Sign in to save
      </Link>
    );
  }
  return (
    <button
      type="button"
      disabled={busy}
      aria-pressed={state.saved}
      onClick={async () => {
        setBusy(true);
        const next = !state.saved;
        const r = await fetch("/api/me/saved", {
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ kind, slug, saved: next }),
        }).catch(() => null);
        if (r?.ok) setState({ signedIn: true, saved: next });
        setBusy(false);
      }}
      className={`${base} ${state.saved ? "border-turquoise bg-turquoise/10" : "border-current/30 hover:border-turquoise"}`}
    >
      <Glyph name="bookmark" size={18} fill={state.saved ? "currentColor" : "none"} />
      {state.saved ? "Saved" : "Save"}
    </button>
  );
}
