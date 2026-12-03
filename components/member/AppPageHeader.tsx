import Link from "next/link";
import { Glyph, type GlyphName } from "@/components/ornaments/Glyph";

/** Compact page heading for the member area (no hero): icon, title, one line of context, optional actions. */
export function AppPageHeader({
  icon,
  title,
  children,
  actions,
  crumb = { href: "/dashboard", label: "Home" },
}: {
  icon: GlyphName;
  title: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
  crumb?: { href: string; label: string };
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-6">
      <div className="min-w-0">
        <Link href={crumb.href} className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-midnight">
          <Glyph name="arrowLeft" size={16} /> {crumb.label}
        </Link>
        <div className="mt-3 flex items-center gap-4">
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-midnight text-turquoise-light">
            <Glyph name={icon} size={24} />
          </span>
          <h1 className="font-serif text-[clamp(1.9rem,3.4vw,2.6rem)] leading-tight text-midnight">{title}</h1>
        </div>
        {children && <p className="mt-3 max-w-2xl text-ink-soft">{children}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </header>
  );
}
