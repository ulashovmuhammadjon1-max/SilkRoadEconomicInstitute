"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { logActivity, requireAdmin } from "@/lib/server/admin-auth";
import { pool, query } from "@/lib/server/db";
import { SUBMISSION_STATUS_LABEL, type SubmissionStatus } from "@/lib/server/forum";
import { notify, notifyMany } from "@/lib/server/member";

export type AdminFormState = { ok?: boolean; message?: string };

const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);

/** "Q: question" / "A: answer" lines into [{q, a}]. */
function parseFaq(s: string) {
  const out: { q: string; a: string }[] = [];
  for (const l of lines(s)) {
    if (/^q:/i.test(l)) out.push({ q: l.slice(2).trim(), a: "" });
    else if (/^a:/i.test(l) && out.length) out[out.length - 1].a = (out[out.length - 1].a + " " + l.slice(2).trim()).trim();
    else if (out.length) out[out.length - 1].a = (out[out.length - 1].a + " " + l).trim();
  }
  return out.filter((f) => f.q && f.a);
}

const editionSchema = z.object({
  slug: z.string().trim().regex(/^[a-z0-9-]{2,60}$/, "Use lower-case letters, numbers and hyphens for the address."),
  name: z.string().trim().min(3, "Add a name.").max(160),
  season: z.string().trim().max(80),
  edition_label: z.string().trim().max(80),
  theme: z.string().trim().max(300),
  intro: z.string().trim().max(2000),
  dates_text: z.string().trim().max(160),
  starts_on: z.string().trim().regex(/^(\d{4}-\d{2}-\d{2})?$/),
  ends_on: z.string().trim().regex(/^(\d{4}-\d{2}-\d{2})?$/),
  submission_deadline: z.string().trim().regex(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})?$/),
  eligibility: z.string().trim().max(1000),
  format: z.string().trim().max(1000),
  instructions: z.string().trim().max(3000),
  requirements: z.string().trim().max(4000),
  themes: z.string().max(4000),
  categories: z.string().max(4000),
  faq: z.string().max(10000),
  summary: z.string().trim().max(3000),
  status: z.enum(["draft", "upcoming", "open", "closed", "archived"]),
});

const FIELDS = Object.keys(editionSchema.shape);

export async function saveEdition(_prev: AdminFormState, form: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const id = Number(form.get("id") || 0);
  const parsed = editionSchema.safeParse(Object.fromEntries(FIELDS.map((k) => [k, String(form.get(k) ?? "")])));
  if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? "Check the form." };
  const d = parsed.data;
  const submissionsOpen = form.get("submissions_open") === "on";
  const makeCurrent = form.get("is_current") === "on";
  const values = [
    d.slug, d.name, d.season, d.edition_label, d.theme, d.intro, d.dates_text, d.starts_on || null, d.ends_on || null,
    d.submission_deadline ? `${d.submission_deadline}:00Z` : null, d.eligibility, d.format, d.instructions, d.requirements,
    JSON.stringify(lines(d.themes)), JSON.stringify(lines(d.categories)), JSON.stringify(parseFaq(d.faq)), d.summary, d.status, submissionsOpen,
  ];
  const client = await pool.connect();
  let savedId = id;
  try {
    await client.query("begin");
    if (makeCurrent) await client.query("update forum_editions set is_current = false where is_current and id <> $1", [id]);
    if (id) {
      await client.query(
        `update forum_editions set slug=$1, name=$2, season=$3, edition_label=$4, theme=$5, intro=$6, dates_text=$7, starts_on=$8, ends_on=$9,
           submission_deadline=$10, eligibility=$11, format=$12, instructions=$13, requirements=$14, themes=$15, categories=$16, faq=$17,
           summary=$18, status=$19, submissions_open=$20, is_current = (is_current or $21), updated_at=now() where id=$22`,
        [...values, makeCurrent, id],
      );
    } else {
      const r = await client.query(
        `insert into forum_editions (slug, name, season, edition_label, theme, intro, dates_text, starts_on, ends_on, submission_deadline,
           eligibility, format, instructions, requirements, themes, categories, faq, summary, status, submissions_open, is_current)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21) returning id`,
        [...values, makeCurrent],
      );
      savedId = r.rows[0].id;
    }
    await client.query("commit");
  } catch (e) {
    await client.query("rollback");
    const msg = (e as { code?: string }).code === "23505" ? "Another edition already uses that address." : "Could not save the edition.";
    await logActivity(admin, id ? "forum.edition.update" : "forum.edition.create", d.slug, "error");
    return { message: msg };
  } finally {
    client.release();
  }
  await logActivity(admin, id ? "forum.edition.update" : "forum.edition.create", `${d.slug} (#${savedId})`);
  revalidatePath("/forum");
  revalidatePath("/");
  revalidatePath("/admin/forum");
  if (!id) redirect(`/admin/forum/editions/${savedId}?saved=1`);
  return { ok: true, message: "Saved." };
}

export async function toggleSubmissions(form: FormData) {
  const admin = await requireAdmin();
  const id = Number(form.get("id"));
  const open = form.get("open") === "1";
  await query("update forum_editions set submissions_open = $1, status = case when $1 then 'open' when status = 'open' then 'closed' else status end, updated_at = now() where id = $2", [open, id]);
  await logActivity(admin, open ? "forum.submissions.open" : "forum.submissions.close", `edition #${id}`);
  revalidatePath("/forum");
  revalidatePath("/");
  revalidatePath("/admin/forum");
}

const ADMIN_STATUSES = ["submitted", "under_review", "revision_requested", "accepted", "rejected"] as const;

export async function reviewSubmission(_prev: AdminFormState, form: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const status = String(form.get("status") ?? "") as SubmissionStatus;
  const feedback = String(form.get("feedback") ?? "").trim().slice(0, 5000);
  const reopened = form.get("reopened") === "on";
  if (!(ADMIN_STATUSES as readonly string[]).includes(status)) return { message: "Choose a status." };
  const rows = await query<{ user_id: string; status: SubmissionStatus; feedback: string; title: string }>(
    "select user_id, status, feedback, title from forum_submissions where id = $1",
    [id],
  );
  const prev = rows[0];
  if (!prev) return { message: "Submission not found." };
  await query("update forum_submissions set status = $1, feedback = $2, reopened = $3, updated_at = now() where id = $4", [status, feedback, reopened, id]);
  if (prev.status !== status) {
    await notify(prev.user_id, {
      category: "research",
      title: `Your Research Forum submission is now: ${SUBMISSION_STATUS_LABEL[status]}`,
      body: prev.title ? `"${prev.title}"` : "",
      link: "/forum/my",
    });
  } else if (feedback && feedback !== prev.feedback) {
    await notify(prev.user_id, { category: "research", title: "New feedback on your Research Forum submission", link: "/forum/my" });
  }
  await logActivity(admin, "forum.submission.review", `${id} → ${status}${reopened ? " (reopened)" : ""}`);
  revalidatePath(`/admin/forum/submissions/${id}`);
  return { ok: true, message: "Saved. The participant has been notified." };
}

export async function announceToParticipants(_prev: AdminFormState, form: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const editionId = Number(form.get("edition_id"));
  const title = String(form.get("title") ?? "").trim().slice(0, 160);
  const body = String(form.get("body") ?? "").trim().slice(0, 2000);
  if (title.length < 3) return { message: "Add a title." };
  const users = await query<{ user_id: string }>("select user_id from forum_submissions where edition_id = $1", [editionId]);
  if (users.length === 0) return { message: "Nobody has registered for this edition yet." };
  await notifyMany(users.map((u) => u.user_id), { category: "events", title, body, link: "/forum/my" });
  await logActivity(admin, "forum.announcement", `edition #${editionId}: ${title} (${users.length} participants)`);
  return { ok: true, message: `Sent to ${users.length} participant${users.length === 1 ? "" : "s"}.` };
}
