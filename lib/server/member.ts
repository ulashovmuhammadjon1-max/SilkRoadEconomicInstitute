import "server-only";
import { query } from "./db";

/** Member settings, notifications, saved items and reading history. Every function takes the user id from the session. */

export type MemberSettings = {
  notify_email: boolean;
  notify_events: boolean;
  notify_research: boolean;
  role: "member" | "judge";
  status: "active" | "suspended";
};

export async function getSettings(userId: string): Promise<MemberSettings> {
  const rows = await query<MemberSettings>(
    "select notify_email, notify_events, notify_research, role, status from member_settings where user_id = $1",
    [userId],
  );
  return rows[0] ?? { notify_email: true, notify_events: true, notify_research: true, role: "member", status: "active" };
}

export async function isSuspended(userId: string) {
  const rows = await query("select 1 from member_settings where user_id = $1 and status = 'suspended'", [userId]);
  return rows.length > 0;
}

/* ---------- Notifications ---------- */

export type NotificationCategory = "account" | "events" | "research";
export type Notification = { id: number; category: NotificationCategory; title: string; body: string; link: string; read_at: Date | null; created_at: Date };

type NotifyInput = { category: NotificationCategory; title: string; body?: string; link?: string; dedupeKey?: string };

/**
 * Stores a notification for one member, unless they switched that category off.
 * Account notifications (confirmations of their own actions) are always stored.
 */
export async function notify(userId: string, n: NotifyInput) {
  await query(
    `insert into notifications (user_id, category, title, body, link, dedupe_key)
     select $1, $2, $3, $4, $5, $6
     where $2 = 'account' or not exists (
       select 1 from member_settings s where s.user_id = $1 and (
         ($2 = 'events' and not s.notify_events) or ($2 = 'research' and not s.notify_research)))
     on conflict do nothing`,
    [userId, n.category, n.title.slice(0, 200), n.body ?? "", n.link ?? "", n.dedupeKey ?? null],
  );
}

/** Sends one notification to many members (announcements), respecting each member's preferences. */
export async function notifyMany(userIds: string[] | "all", n: NotifyInput) {
  const audience = userIds === "all" ? `select id from "user"` : `select unnest($6::text[])`;
  await query(
    `insert into notifications (user_id, category, title, body, link, dedupe_key)
     select u.id, $1, $2, $3, $4, $5 from (${audience}) as u(id)
     where $1 = 'account' or not exists (
       select 1 from member_settings s where s.user_id = u.id and (
         ($1 = 'events' and not s.notify_events) or ($1 = 'research' and not s.notify_research)))
     on conflict do nothing`,
    [n.category, n.title.slice(0, 200), n.body ?? "", n.link ?? "", n.dedupeKey ?? null, ...(userIds === "all" ? [] : [userIds])],
  );
}

/** Deadline reminders are created when the member next looks, so no scheduler is needed. */
async function createDeadlineReminders(userId: string) {
  await query(
    `insert into notifications (user_id, category, title, body, link, dedupe_key)
     select s.user_id, 'events', 'Research Forum deadline in less than 7 days',
       'The submission deadline for ' || e.name || ' is ' || to_char(e.submission_deadline at time zone 'UTC', 'FMMonth FMDD, YYYY') || '.',
       '/forum/submit', 'forum-deadline-' || e.id
     from forum_submissions s join forum_editions e on e.id = s.edition_id
     where s.user_id = $1 and s.status in ('draft','revision_requested')
       and e.submission_deadline between now() and now() + interval '7 days'
       and not exists (select 1 from member_settings m where m.user_id = $1 and not m.notify_events)
     on conflict do nothing`,
    [userId],
  );
}

export async function listNotifications(userId: string, limit = 30) {
  await createDeadlineReminders(userId).catch(() => {});
  return query<Notification>(
    "select id, category, title, body, link, read_at, created_at from notifications where user_id = $1 order by created_at desc, id desc limit $2",
    [userId, limit],
  );
}

export async function unreadCount(userId: string) {
  await createDeadlineReminders(userId).catch(() => {});
  const rows = await query<{ n: number }>("select count(*)::int as n from notifications where user_id = $1 and read_at is null", [userId]);
  return rows[0]?.n ?? 0;
}

export async function markRead(userId: string, id: number | "all") {
  if (id === "all") await query("update notifications set read_at = now() where user_id = $1 and read_at is null", [userId]);
  else await query("update notifications set read_at = coalesce(read_at, now()) where user_id = $1 and id = $2", [userId, id]);
}

/* ---------- Saved library and reading history ---------- */

export type SavedRef = { kind: "article" | "paper" | "brief"; slug: string; created_at: Date };

export async function listSaved(userId: string) {
  return query<SavedRef>("select kind, slug, created_at from saved_items where user_id = $1 order by created_at desc", [userId]);
}

export async function isSaved(userId: string, kind: string, slug: string) {
  return (await query("select 1 from saved_items where user_id = $1 and kind = $2 and slug = $3", [userId, kind, slug])).length > 0;
}

export async function setSaved(userId: string, kind: string, slug: string, saved: boolean) {
  if (saved) await query("insert into saved_items (user_id, kind, slug) values ($1,$2,$3) on conflict do nothing", [userId, kind, slug]);
  else await query("delete from saved_items where user_id = $1 and kind = $2 and slug = $3", [userId, kind, slug]);
}

export async function recordView(userId: string, kind: string, slug: string) {
  await query(
    "insert into post_views (user_id, kind, slug) values ($1,$2,$3) on conflict (user_id, kind, slug) do update set viewed_at = now()",
    [userId, kind, slug],
  );
}

export async function recentViews(userId: string, limit = 6) {
  return query<{ kind: "article" | "paper" | "brief"; slug: string; viewed_at: Date }>(
    "select kind, slug, viewed_at from post_views where user_id = $1 order by viewed_at desc limit $2",
    [userId, limit],
  );
}
