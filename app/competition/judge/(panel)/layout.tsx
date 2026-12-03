import Link from "next/link";
import { requireJudge } from "@/lib/server/comp/core";
import { logoutJudge } from "../actions";

export default async function JudgeLayout({ children }: { children: React.ReactNode }) {
  const s = await requireJudge();
  return (
    <div className="page py-8 md:py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="pop-label !text-pop-teal-ink">Judging · {s.name}</p>
          <Link href="/competition/judge" className="text-3xl font-black tracking-tight md:text-4xl">
            Score the teams
          </Link>
        </div>
        <div className="flex gap-3">
          {s.kind === "organizer" && (
            <Link href="/competition/organizer" className="pop-btn pop-btn-ghost min-h-11 px-5 text-sm">
              Organizer panel
            </Link>
          )}
          <form action={logoutJudge}>
            <button type="submit" className="pop-btn pop-btn-ghost min-h-11 px-5 text-sm">
              Sign out
            </button>
          </form>
        </div>
      </div>
      <div className="mt-6">{children}</div>
    </div>
  );
}
