import { OrgTabs } from "@/components/comp/org/OrgTabs";
import { ToastHost } from "@/components/comp/org/Toast";
import { requireOrganizer } from "@/lib/server/comp/core";
import { logoutOrganizer } from "../actions";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  await requireOrganizer();
  return (
    <ToastHost>
    <div className="page py-8 md:py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="pop-label !text-pop-orange-ink">Organizer</p>
          <h1 className="text-3xl font-black tracking-tight md:text-4xl">Control panel</h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <a href="/competition/judge" className="pop-btn pop-btn-ghost min-h-11 px-5 text-sm">
            Judge as organizer
          </a>
          <form action={logoutOrganizer}>
            <button type="submit" className="pop-btn pop-btn-ghost min-h-11 px-5 text-sm">
              Sign out
            </button>
          </form>
        </div>
      </div>
      <OrgTabs />
      <div className="mt-6">{children}</div>
    </div>
    </ToastHost>
  );
}
