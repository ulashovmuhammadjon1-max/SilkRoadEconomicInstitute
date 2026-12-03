import Image from "next/image";
import Link from "next/link";
import { HeaderAccount } from "@/components/header/HeaderAccount";
import { MemberDrawer, MemberNavLinks, type NavSection } from "@/components/member/MemberNav";
import { Glyph } from "@/components/ornaments/Glyph";
import { adminState } from "@/lib/server/admin-auth";
import { getUser } from "@/lib/server/session";
import { site } from "@/lib/site";

/**
 * The signed-in member area: a sidebar of places to go, a slim top bar with
 * notifications and the account menu, and the page itself.
 * Each page still checks the session itself (requireUser); the admin link is
 * only shown, never trusted, and /admin re-checks everything on the server.
 */
export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  const admin = user ? await adminState().catch(() => "none" as const) : "none";

  const sections: NavSection[] = [
    { items: [{ href: "/dashboard", label: "Home", icon: "home" }] },
    { title: "Read", items: [{ href: "/dashboard/articles", label: "Articles", icon: "book" }] },
    {
      title: "Programmes",
      items: [
        { href: "/dashboard/forum", label: "Research Forum", icon: "forum" },
        { href: "/forum/my", label: "My submissions", icon: "doc" },
        { href: "/dashboard/competition", label: "Case Competition", icon: "trophy" },
      ],
    },
    {
      title: "Your library",
      items: [
        { href: "/saved", label: "Saved", icon: "bookmark" },
        { href: "/notifications", label: "Notifications", icon: "bell" },
      ],
    },
    {
      title: "Account",
      items: [
        { href: "/account/settings", label: "Settings", icon: "gear" },
        ...(admin === "none" ? [] : [{ href: admin === "admin" ? "/admin" : "/admin/verify", label: "Admin dashboard", icon: "shield" as const }]),
      ],
    },
  ];

  return (
    <div className="flex min-h-screen flex-1 bg-cream-50">
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <aside className="on-dark sticky top-0 hidden h-screen w-64 shrink-0 flex-col overflow-y-auto bg-midnight px-3 pb-6 pt-5 text-cream lg:flex">
        <Link href="/" className="mb-8 flex items-center gap-3 px-3">
          <Image src="/logo.png" alt="" width={36} height={36} className="h-9 w-9 shrink-0" />
          <span className="leading-tight">
            <span className="block font-serif text-[1.3rem] tracking-[0.04em]">{site.shortName}</span>
            <span className="block font-mono text-[0.6rem] uppercase tracking-[0.14em] text-turquoise-light">Member area</span>
          </span>
        </Link>
        <nav aria-label="Member" className="flex-1">
          <MemberNavLinks sections={sections} />
        </nav>
        <Link href="/" className="mt-8 flex min-h-10 items-center gap-3 rounded-md px-3 py-2 text-[0.9rem] text-cream/60 hover:bg-white/5 hover:text-cream">
          <Glyph name="globe" size={18} />
          Back to the website
        </Link>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-3 border-b border-cream-300 bg-paper/95 px-4 backdrop-blur-md md:px-8">
          <div className="flex items-center gap-2">
            <MemberDrawer sections={sections} />
            <Link href="/dashboard" className="flex items-center gap-2 lg:hidden">
              <Image src="/logo.png" alt="" width={30} height={30} className="h-7 w-7" />
              <span className="font-serif text-[1.15rem] tracking-[0.04em] text-midnight">{site.shortName}</span>
            </Link>
          </div>
          <div className="flex items-center gap-2 md:gap-4">
            <Link href="/" className="hidden text-sm text-ink-soft hover:text-midnight sm:inline">
              Visit website
            </Link>
            <HeaderAccount tone="light" />
          </div>
        </header>
        <main id="main" className="flex-1">
          {children}
        </main>
      </div>
    </div>
  );
}
