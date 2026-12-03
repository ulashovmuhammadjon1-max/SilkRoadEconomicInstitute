import type { Metadata } from "next";
import Link from "next/link";
import { CompNav } from "@/components/comp/CompNav";
import { compEnabled, getSession, getSettings } from "@/lib/server/comp/core";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const name = compEnabled() ? (await getSettings()).name : "SREI Economics Case Competition";
  return {
    title: { default: name, template: `%s | ${name}` },
    description: "Three economic challenges. Ten competing teams. One opportunity to turn ideas into impactful policy solutions.",
    robots: { index: true },
  };
}

export default async function CompetitionLayout({ children }: { children: React.ReactNode }) {
  const session = compEnabled() ? await getSession() : null;
  return (
    <div className="comp flex min-h-screen flex-col bg-pop-cream text-pop-ink">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <CompNav kind={session?.kind ?? null} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <footer className="bg-pop-night text-white/80">
        <div className="page flex flex-col gap-6 py-10 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-serif text-2xl text-white">Case Competition</p>
            <p className="mt-1 text-sm text-white/60">Organized by the Silk Road Economic Institute</p>
          </div>
          <nav aria-label="Competition footer" className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <Link href="/competition/results" className="hover:text-white">Results</Link>
            <Link href="/competition/judge" className="hover:text-white">Judges</Link>
            <Link href="/competition/organizer" className="hover:text-white">Organizer</Link>
            <Link href="/" className="hover:text-white">silkroadecon.asia</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
