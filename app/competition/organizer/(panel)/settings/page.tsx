import type { Metadata } from "next";
import { Field, FormAct } from "@/components/comp/org/FormAct";
import { getSettings } from "@/lib/server/comp/core";
import { saveSettings } from "../../actions";

export const metadata: Metadata = { title: "Organizer · Settings", robots: { index: false } };

export default async function SettingsPage() {
  const s = await getSettings();
  return (
    <section className="pop-card max-w-3xl p-6">
      <FormAct action={saveSettings} submit="Save settings">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Competition name" name="name" defaultValue={s.name} required maxLength={120} /></div>
          <Field label="Competition date" name="event_date" defaultValue={s.event_date} required hint="As it should appear on certificates, e.g. 20 December 2026" maxLength={60} />
          <Field label="Maximum teams" name="max_teams" type="number" defaultValue={s.max_teams} required />
          <Field label="Discussion time (minutes)" name="discussion_minutes" type="number" defaultValue={s.discussion_seconds / 60} required />
          <Field label="Presentation & submission window (minutes)" name="presentation_minutes" type="number" defaultValue={s.presentation_minutes} required />
        </div>
        <div className="mt-5 space-y-3">
          <label className="flex items-center gap-3 font-semibold">
            <input type="checkbox" name="registration_open" defaultChecked={s.registration_open} className="h-5 w-5 accent-pop-orange" /> Registration open
          </label>
          <label className="flex items-center gap-3 font-semibold">
            <input type="checkbox" name="lock_workspace_at_time_up" defaultChecked={s.lock_workspace_at_time_up} className="h-5 w-5 accent-pop-orange" /> Lock the team workspace when discussion time is up
          </label>
        </div>
      </FormAct>
    </section>
  );
}
