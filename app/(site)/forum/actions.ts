"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { query } from "@/lib/server/db";
import { canEdit, getCurrentEdition, getMySubmission } from "@/lib/server/forum";
import { storeUpload } from "@/lib/server/media";
import { notify } from "@/lib/server/member";
import { getUser } from "@/lib/server/session";

export type SubmitState = { ok?: boolean; submitted?: boolean; message?: string; errors?: Record<string, string> };

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

const schema = z.object({
  title: z.string().trim().max(220, "Keep the title under 220 characters."),
  abstract: z.string().trim().max(4000).refine((s) => words(s) <= 300, "The abstract can be at most 300 words."),
  category: z.string().trim().max(160),
  author_name: z.string().trim().max(120),
  co_authors: z.string().trim().max(500),
  institution: z.string().trim().max(160),
  extra: z.string().trim().max(2000),
  intent: z.enum(["draft", "submit"]),
});

/**
 * Saves the signed-in member's submission for the current edition.
 * Members can only save a draft or submit; every other status is set by administrators.
 */
export async function saveSubmission(_prev: SubmitState, form: FormData): Promise<SubmitState> {
  const user = await getUser();
  if (!user) return { message: "Please sign in again." };
  const edition = await getCurrentEdition();
  if (!edition.id) return { message: "Submissions are not available right now." };

  const existing = await getMySubmission(user.id, edition.id);
  if (!canEdit(existing, edition)) return { message: "This submission is locked and can no longer be edited." };

  const parsed = schema.safeParse(Object.fromEntries(["title", "abstract", "category", "author_name", "co_authors", "institution", "extra", "intent"].map((k) => [k, String(form.get(k) ?? "")])));
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[String(i.path[0])] = i.message;
    return { errors, message: "Please check the highlighted fields." };
  }
  const d = parsed.data;
  if (d.category && edition.categories.length && !edition.categories.includes(d.category)) {
    return { errors: { category: "Choose a category from the list." } };
  }

  let fileId = existing?.file_id ?? null;
  const file = form.get("paper");
  if (file instanceof File && file.size > 0) {
    const up = await storeUpload(file, { kind: "paper", ownerUserId: user.id, isPublic: false });
    if (!up.ok) return { errors: { paper: up.error } };
    fileId = up.id;
  }

  if (d.intent === "submit") {
    const errors: Record<string, string> = {};
    if (d.title.length < 3) errors.title = "Add the title of your research.";
    if (words(d.abstract) < 30) errors.abstract = "Write an abstract of at least 30 words (at most 300).";
    if (d.author_name.length < 2) errors.author_name = "Add the author's name.";
    if (d.institution.length < 2) errors.institution = "Add your school or university.";
    if (edition.categories.length && !d.category) errors.category = "Choose a category.";
    if (Object.keys(errors).length) return { errors, message: "A few details are needed before you can submit." };
  }

  // Members never set review statuses: a draft stays a draft, "submit" moves it to submitted.
  // A revision or a reopened submission returns to "submitted" when sent again.
  const prevStatus = existing?.status ?? "draft";
  const nextStatus = d.intent === "submit" ? "submitted" : prevStatus === "draft" ? "draft" : prevStatus;
  const reopened = d.intent === "submit" ? false : (existing?.reopened ?? false);

  await query(
    `insert into forum_submissions (edition_id, user_id, title, abstract, category, author_name, co_authors, institution, extra, file_id, status, reopened, submitted_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12, case when $11 = 'submitted' then now() end)
     on conflict (edition_id, user_id) do update set
       title = excluded.title, abstract = excluded.abstract, category = excluded.category, author_name = excluded.author_name,
       co_authors = excluded.co_authors, institution = excluded.institution, extra = excluded.extra, file_id = excluded.file_id,
       status = excluded.status, reopened = excluded.reopened,
       submitted_at = case when excluded.status = 'submitted' then now() else forum_submissions.submitted_at end,
       updated_at = now()`,
    [edition.id, user.id, d.title, d.abstract, d.category, d.author_name, d.co_authors, d.institution, d.extra, fileId, nextStatus, reopened],
  );

  if (!existing) {
    await notify(user.id, { category: "account", title: "Research Forum registration received", body: `You are registered for the ${edition.name}.`, link: "/forum/my" });
  }
  if (d.intent === "submit") {
    await notify(user.id, { category: "account", title: "Submission received", body: `Your research "${d.title}" was submitted to the ${edition.name}.`, link: "/forum/my" });
  }
  revalidatePath("/forum/my");
  revalidatePath("/forum/submit");
  return d.intent === "submit"
    ? { ok: true, submitted: true, message: "Your submission has been received. You can follow its status in My Research Forum." }
    : { ok: true, message: "Draft saved." };
}
