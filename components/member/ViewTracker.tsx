"use client";

import { useEffect } from "react";

/** Records the visit for a signed-in member's "Recently viewed" list (the server ignores visitors). */
export function ViewTracker({ kind, slug }: { kind: "article" | "paper" | "brief"; slug: string }) {
  useEffect(() => {
    const t = setTimeout(() => {
      fetch("/api/me/viewed", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, slug }),
        keepalive: true,
      }).catch(() => {});
    }, 1500);
    return () => clearTimeout(t);
  }, [kind, slug]);
  return null;
}
