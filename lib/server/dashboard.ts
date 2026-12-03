import "server-only";
import { query } from "./db";

/** Read-only data for the member dashboard. Everything is scoped to the session's user id. */

export type ActivityStatus = "Registration open" | "Submissions open" | "Upcoming" | "In progress" | "Completed" | "Registration closed";

export type Activity = { key: string; title: string; kind: string; when: string; status: ActivityStatus; href: string; deadline: Date | null };

const today = () => new Date(new Date().toISOString().slice(0, 10));

export async function upcomingActivities(): Promise<Activity[]> {
  const out: Activity[] = [];
  const [edition] = await query<{
    name: string; dates_text: string; starts_on: Date | null; ends_on: Date | null; submission_deadline: Date | null; submissions_open: boolean; status: string;
  }>("select name, dates_text, starts_on, ends_on, submission_deadline, submissions_open, status from forum_editions where is_current limit 1").catch(() => []);
  if (edition) {
    const t = today();
    const deadlinePassed = edition.submission_deadline ? edition.submission_deadline < new Date() : false;
    const status: ActivityStatus =
      edition.status === "archived" || (edition.ends_on && edition.ends_on < t)
        ? "Completed"
        : edition.starts_on && edition.starts_on <= t
          ? "In progress"
          : edition.submissions_open && !deadlinePassed
            ? "Submissions open"
            : "Upcoming";
    out.push({ key: "forum", title: edition.name, kind: "Research Forum", when: edition.dates_text, status, href: "/forum", deadline: status === "Submissions open" ? edition.submission_deadline : null });
  }
  const [comp] = await query<{ name: string; event_date: string; registration_open: boolean; status: string; results_published: boolean; max_teams: number; teams: number }>(
    `select name, event_date, registration_open, status, results_published, max_teams,
       (select count(*)::int from comp_teams where status = 'registered') as teams from comp_settings where id = 1`,
  ).catch(() => []);
  if (comp) {
    const status: ActivityStatus =
      comp.status === "ended" || comp.results_published
        ? "Completed"
        : comp.status === "live" || comp.status === "paused"
          ? "In progress"
          : comp.registration_open
            ? "Registration open"
            : "Registration closed";
    out.push({ key: "competition", title: comp.name, kind: "Case Competition", when: comp.event_date.startsWith("[") ? "" : comp.event_date, status, href: "/competition", deadline: null });
  }
  return out;
}

export type MyForum = { id: string; title: string; status: string; edition: string; editionSlug: string; deadline: Date | null; updated_at: Date };
export async function myForumSubmissions(userId: string) {
  return query<MyForum>(
    `select s.id, s.title, s.status, e.name as edition, e.slug as "editionSlug", e.submission_deadline as deadline, s.updated_at
     from forum_submissions s join forum_editions e on e.id = s.edition_id where s.user_id = $1 order by s.updated_at desc`,
    [userId],
  ).catch(() => [] as MyForum[]);
}

export type MyTeam = { team_code: string | null; name: string; status: string; is_leader: boolean };
export async function myCompetitionTeam(userId: string) {
  const rows = await query<MyTeam>(
    `select t.team_code, t.name, t.status, m.is_leader from comp_members m join comp_teams t on t.id = m.team_id
     where m.user_id = $1 and t.status <> 'removed' limit 1`,
    [userId],
  ).catch(() => [] as MyTeam[]);
  return rows[0] ?? null;
}

export type Announcement = { id: number; title: string; body: string; link: string; created_at: Date };
export async function activeAnnouncements(placements: string[], limit = 3) {
  return query<Announcement>(
    "select id, title, body, link, created_at from site_announcements where active and placement = any($1::text[]) order by created_at desc limit $2",
    [placements, limit],
  ).catch(() => [] as Announcement[]);
}
