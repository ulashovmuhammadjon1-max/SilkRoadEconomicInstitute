import "server-only";
import { cache } from "react";
import { getForum } from "@/lib/content";
import { databaseUrl, query } from "./db";

/**
 * Research Forum editions and submissions.
 * Editions come from the database (managed in /admin/forum). Without a database
 * (local builds, tests) the current edition is read from content/forum.json.
 */

export type TimelineItem = { label: string; date: string; isoDate?: string };
export type RubricItem = { criterion: string; points: number; description: string };
export type FaqItem = { q: string; a: string };

export type EditionStatus = "draft" | "upcoming" | "open" | "closed" | "archived";

export type Edition = {
  id: number | null;
  slug: string;
  name: string;
  season: string;
  editionLabel: string;
  theme: string;
  intro: string;
  datesText: string;
  startsOn: string | null; // YYYY-MM-DD
  endsOn: string | null;
  submissionDeadline: string | null; // ISO
  eligibility: string;
  format: string;
  instructions: string;
  requirements: string;
  themes: string[];
  timeline: TimelineItem[];
  rubric: RubricItem[];
  awards: string[];
  faq: FaqItem[];
  categories: string[];
  status: EditionStatus;
  submissionsOpen: boolean;
  isCurrent: boolean;
  summary: string;
};

export type SubmissionStatus = "draft" | "submitted" | "under_review" | "revision_requested" | "accepted" | "rejected";

export const SUBMISSION_STATUS_LABEL: Record<SubmissionStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  under_review: "Under review",
  revision_requested: "Revision requested",
  accepted: "Accepted",
  rejected: "Rejected",
};

export const EDITION_STATUS_LABEL: Record<EditionStatus, string> = {
  draft: "Draft",
  upcoming: "Upcoming",
  open: "Submissions open",
  closed: "Closed",
  archived: "Archived",
};

export type Submission = {
  id: string;
  edition_id: number;
  user_id: string;
  title: string;
  abstract: string;
  category: string;
  author_name: string;
  co_authors: string;
  institution: string;
  extra: string;
  file_id: string | null;
  file_name: string | null;
  status: SubmissionStatus;
  feedback: string;
  reopened: boolean;
  submitted_at: Date | null;
  created_at: Date;
  updated_at: Date;
};

type EditionRow = {
  id: number; slug: string; name: string; season: string; edition_label: string; theme: string; intro: string; dates_text: string;
  starts_on: Date | string | null; ends_on: Date | string | null; submission_deadline: Date | null; eligibility: string; format: string;
  instructions: string; requirements: string; themes: string[]; timeline: TimelineItem[]; rubric: RubricItem[]; awards: string[];
  faq: FaqItem[]; categories: string[]; status: EditionStatus; submissions_open: boolean; is_current: boolean; summary: string;
};

const hasDb = () => Boolean(databaseUrl());

function day(v: Date | string | null): string | null {
  if (!v) return null;
  if (typeof v === "string") return v.slice(0, 10);
  // DATE columns arrive as local-midnight Date objects.
  const y = v.getFullYear(), m = String(v.getMonth() + 1).padStart(2, "0"), d = String(v.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function fromRow(r: EditionRow): Edition {
  return {
    id: r.id, slug: r.slug, name: r.name, season: r.season, editionLabel: r.edition_label, theme: r.theme, intro: r.intro,
    datesText: r.dates_text, startsOn: day(r.starts_on), endsOn: day(r.ends_on),
    submissionDeadline: r.submission_deadline ? new Date(r.submission_deadline).toISOString() : null,
    eligibility: r.eligibility, format: r.format, instructions: r.instructions, requirements: r.requirements,
    themes: r.themes ?? [], timeline: r.timeline ?? [], rubric: r.rubric ?? [], awards: r.awards ?? [], faq: r.faq ?? [],
    categories: r.categories ?? [], status: r.status, submissionsOpen: r.submissions_open, isCurrent: r.is_current, summary: r.summary,
  };
}

/** The current edition as described in content/forum.json (used only without a database). */
function fileEdition(): Edition {
  const c = getForum().current;
  return {
    id: null, slug: "winter-2026", name: c.name, season: c.season ?? "", editionLabel: c.edition ?? "",
    theme: "Migration, remittances and Central Asian economies",
    intro: "A student research forum on how migration and remittances shape Central Asia's economy.",
    datesText: c.dates, startsOn: c.forumDateStart || null, endsOn: c.forumDateEnd || null,
    submissionDeadline: c.submissionDeadline && /^\d{4}-\d{2}-\d{2}/.test(c.submissionDeadline) ? new Date(c.submissionDeadline).toISOString() : null,
    eligibility: c.eligibility, format: c.format, instructions: c.howToSubmit,
    requirements: (c.steps ?? []).map((s) => `${s.title}: ${s.text}`).join("\n"),
    themes: c.themes, timeline: c.timeline, rubric: c.rubric, awards: c.awards, faq: [], categories: c.themes,
    status: c.status === "open" ? "open" : c.status === "closed" ? "closed" : "upcoming",
    submissionsOpen: false, isCurrent: true, summary: "",
  };
}

const SELECT = "select * from forum_editions";

export const getCurrentEdition = cache(async (): Promise<Edition> => {
  if (hasDb()) {
    try {
      const rows = await query<EditionRow>(`${SELECT} where is_current limit 1`);
      if (rows[0]) return fromRow(rows[0]);
    } catch (e) {
      console.error("[forum] database read failed, using content/forum.json:", (e as Error).message);
    }
  }
  return fileEdition();
});

/** Earlier editions for the archive (closed or archived, not the current one). */
export const listPastEditions = cache(async (): Promise<Edition[]> => {
  if (!hasDb()) return [];
  try {
    const rows = await query<EditionRow>(`${SELECT} where not is_current and status in ('closed','archived') order by starts_on desc nulls last, id desc`);
    return rows.map(fromRow);
  } catch {
    return [];
  }
});

export async function getEdition(slug: string): Promise<Edition | null> {
  if (!hasDb()) {
    const f = fileEdition();
    return f.slug === slug ? f : null;
  }
  try {
    const rows = await query<EditionRow>(`${SELECT} where slug = $1 and status <> 'draft'`, [slug]);
    return rows[0] ? fromRow(rows[0]) : null;
  } catch {
    return null;
  }
}

export async function getEditionById(id: number): Promise<Edition | null> {
  const rows = await query<EditionRow>(`${SELECT} where id = $1`, [id]);
  return rows[0] ? fromRow(rows[0]) : null;
}

export async function listAllEditions(): Promise<(Edition & { submissionCount: number })[]> {
  const rows = await query<EditionRow & { n: number }>(
    `select e.*, (select count(*)::int from forum_submissions s where s.edition_id = e.id and s.status <> 'draft') as n
     from forum_editions e order by e.is_current desc, e.starts_on desc nulls last, e.id desc`,
  );
  return rows.map((r) => ({ ...fromRow(r), submissionCount: r.n }));
}

const SUB_SELECT = `select s.*, m.filename as file_name from forum_submissions s left join media m on m.id = s.file_id`;

export async function getMySubmission(userId: string, editionId: number): Promise<Submission | null> {
  const rows = await query<Submission>(`${SUB_SELECT} where s.user_id = $1 and s.edition_id = $2`, [userId, editionId]);
  return rows[0] ?? null;
}

/** All of a member's submissions across editions (for "My Research Forum" and the dashboard). */
export async function listMySubmissions(userId: string) {
  return query<Submission & { edition_name: string; edition_slug: string; submission_deadline: Date | null; submissions_open: boolean }>(
    `${SUB_SELECT.replace("select s.*", "select s.*, e.name as edition_name, e.slug as edition_slug, e.submission_deadline, e.submissions_open")}
     join forum_editions e on e.id = s.edition_id where s.user_id = $1 order by s.created_at desc`,
    [userId],
  );
}

export function deadlinePassed(edition: Pick<Edition, "submissionDeadline">, now = Date.now()) {
  return Boolean(edition.submissionDeadline && new Date(edition.submissionDeadline).getTime() < now);
}

/**
 * A member may edit while submissions are open and the deadline has not passed,
 * or when an administrator reopened it or asked for a revision.
 */
export function canEdit(
  submission: Pick<Submission, "status" | "reopened"> | null,
  edition: Pick<Edition, "submissionDeadline" | "submissionsOpen">,
) {
  if (submission && (submission.reopened || submission.status === "revision_requested")) return true;
  if (submission && !["draft", "submitted"].includes(submission.status)) return false;
  return edition.submissionsOpen && !deadlinePassed(edition);
}

/** Active announcements for a page placement. */
export async function activeAnnouncements(placement: "forum" | "competition" | "dashboard") {
  if (!hasDb()) return [];
  try {
    return await query<{ id: number; title: string; body: string; link: string; created_at: Date }>(
      `select id, title, body, link, created_at from site_announcements
       where active and placement in ($1, 'all') order by created_at desc limit 5`,
      [placement],
    );
  } catch {
    return [];
  }
}

/** Splits "Title: text" lines into steps. */
export function stepsOf(requirements: string) {
  return requirements
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const i = l.indexOf(": ");
      return i > 0 ? { title: l.slice(0, i), text: l.slice(i + 2) } : { title: l, text: "" };
    });
}

/** FAQ shown when the edition has none: only facts already published for this edition. */
export function defaultFaq(e: Edition): FaqItem[] {
  const out: FaqItem[] = [];
  if (e.eligibility) out.push({ q: "Who can take part?", a: e.eligibility });
  if (e.format) out.push({ q: "Where does the forum take place?", a: e.format });
  if (/300-word/i.test(e.requirements + e.instructions)) {
    out.push({ q: "What do I need to submit?", a: "A 300-word abstract describing your research question, data and method. A full paper is optional." });
  }
  if (e.datesText) out.push({ q: "When is the forum?", a: e.datesText });
  out.push({ q: "Do I need an account?", a: "Yes. Registering and submitting on the site needs a free SREI account, so you can follow the status of your submission." });
  return out;
}

export function formatDeadline(iso: string) {
  return new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC", timeZoneName: "short" });
}
