import Link from "next/link";

/** Small shared building blocks for the admin dashboard (server components). */

export function AdminTitle({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: React.ReactNode }) {
  return (
    <header className="mb-8 flex flex-col gap-4 border-b border-cream-300 pb-6 md:flex-row md:items-end md:justify-between">
      <div>
        {eyebrow ? <p className="label">{eyebrow}</p> : null}
        <h1 className="mt-1 font-serif text-4xl leading-tight text-navy md:text-5xl">{title}</h1>
      </div>
      {children ? <div className="flex flex-wrap gap-2">{children}</div> : null}
    </header>
  );
}

export function Flash({ msg, error }: { msg?: string; error?: string }) {
  if (error) return <p role="alert" className="mb-6 border-l-2 border-rust bg-white px-4 py-3 text-sm text-rust">{error}</p>;
  if (msg) return <p role="status" className="mb-6 border-l-2 border-turquoise bg-white px-4 py-3 text-sm text-navy">{msg}</p>;
  return null;
}

export function Stat({ label, value, href, note }: { label: string; value: number | string; href?: string; note?: string }) {
  const inner = (
    <>
      <span className="block font-mono text-label uppercase tracking-[0.12em] text-ink-muted">{label}</span>
      <span className="mt-2 block font-serif text-4xl text-navy tnum">{value}</span>
      {note ? <span className="mt-1 block text-xs text-ink-muted">{note}</span> : null}
    </>
  );
  return href ? (
    <Link href={href} className="block border-t-2 border-navy bg-white px-4 py-4 transition-colors hover:border-turquoise">
      {inner}
    </Link>
  ) : (
    <div className="border-t-2 border-navy bg-white px-4 py-4">{inner}</div>
  );
}

export function Section({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="mb-10">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 className="font-serif text-2xl text-navy">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function TableWrap({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div className="overflow-x-auto border border-cream-300 bg-white" tabIndex={0} role="region" aria-label={label}>
      <table className="admin-table w-full min-w-[640px] text-left text-sm">{children}</table>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="border border-dashed border-cream-400 bg-white px-4 py-6 text-sm text-ink-muted">{children}</p>;
}

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "good" | "warn" | "bad" | "info"; children: React.ReactNode }) {
  const tones = {
    neutral: "border-cream-400 text-ink-soft",
    good: "border-turquoise text-turquoise-ink",
    warn: "border-gold text-gold-dark",
    bad: "border-coral text-coral-ink",
    info: "border-lavender text-lavender-ink",
  } as const;
  return <span className={`inline-flex items-center border px-2 py-0.5 font-mono text-[0.68rem] uppercase tracking-[0.08em] ${tones[tone]}`}>{children}</span>;
}

export const btn = "inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium transition-colors";
export const btnPrimary = `${btn} bg-midnight text-cream hover:bg-deep`;
export const btnAccent = `${btn} bg-turquoise text-midnight hover:bg-turquoise-light`;
export const btnGhost = `${btn} border border-navy text-navy hover:bg-navy hover:text-cream`;
export const btnDanger = `${btn} border border-rust text-rust hover:bg-rust hover:text-white`;
export const input = "w-full border border-cream-400 bg-white px-3 py-2 text-sm text-ink focus:border-navy focus:outline-none focus:ring-2 focus:ring-turquoise/40";
export const fieldLabel = "mb-1 block text-sm font-medium text-navy";

export function fmtDate(d: Date | string | null | undefined, withTime = false) {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleString("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }) + (withTime ? " UTC" : "");
}
