"use client";

import { useState } from "react";

export function CopyLink({ path, label = "Copy invite link" }: { path: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(new URL(path, window.location.origin).toString());
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {}
      }}
      className="pop-btn pop-btn-teal min-h-11 px-5 text-sm"
    >
      <span aria-live="polite">{copied ? "Copied!" : label}</span>
    </button>
  );
}
