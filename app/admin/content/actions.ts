"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { query } from "@/lib/server/db";
import { logActivity, requireAdmin } from "@/lib/server/admin-auth";
import { storeUpload } from "@/lib/server/media";

const KINDS = ["article", "paper", "brief"] as const;
type Kind = (typeof KINDS)[number];
const kindPath = (k: Kind) => (k === "article" ? "/articles" : k === "paper" ? "/papers" : "/briefs");

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const lines = (s: string) => s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
const commaList = (s: string) => s.split(",").map((t) => t.trim()).filter(Boolean);
const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 100);

const fail = (to: string, error: string): never => redirect(`${to}${to.includes("?") ? "&" : "?"}error=${encodeURIComponent(error)}`);

const postSchema = z.object({
  kind: z.enum(KINDS),
  title: z.string().min(2, "Add a title (at least 2 characters).").max(220),
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]{1,120}$/, "The web address may use lower-case letters, numbers and hyphens (at least 2 characters)."),
  subtitle: z.string().max(300),
  summary: z.string().max(1500),
  author: z.string().max(300),
  body: z.string().max(400_000),
  categoryId: z.number().int().positive().nullable(),
  coverAlt: z.string().max(300),
  coverUrl: z.string().max(500).refine((v) => v === "" || v.startsWith("/") || /^https:\/\//.test(v), "Image addresses must start with / or https://"),
  featured: z.boolean(),
  refs: z.array(z.string().max(1000)).max(200),
  tags: z.array(z.string().max(60)).max(30),
});

function revalidateAll(kind: Kind, slug?: string) {
  for (const p of ["/", "/articles", "/papers", "/briefs", "/search-index.json", "/sitemap.xml", "/dashboard", "/admin", "/admin/content"]) revalidatePath(p);
  if (slug) revalidatePath(`${kindPath(kind)}/${slug}`);
  if (kind === "article") revalidatePath("/articles/category/[slug]", "page");
}

/** Create or update a post. The button pressed (intent) decides the publication state. */
export async function savePost(f: FormData) {
  const admin = await requireAdmin();
  const id = str(f, "id") || null;
  const intent = str(f, "intent") || "save";
  const kindRaw = str(f, "kind");
  if (!KINDS.includes(kindRaw as Kind)) fail("/admin/content", "Unknown content type.");
  const kind = kindRaw as Kind;
  const formPath = id ? `/admin/content/${id}` : `/admin/content/new?kind=${kind}`;

  const title = str(f, "title");
  const p = postSchema.safeParse({
    kind,
    title,
    slug: str(f, "slug") || slugify(title),
    subtitle: str(f, "subtitle"),
    summary: str(f, "summary"),
    author: str(f, "author"),
    body: String(f.get("body") ?? ""),
    categoryId: Number(str(f, "categoryId")) || null,
    coverAlt: str(f, "coverAlt"),
    coverUrl: str(f, "coverUrl"),
    featured: f.get("featured") === "on",
    refs: lines(str(f, "refs")),
    tags: commaList(str(f, "tags")),
  });
  if (!p.success) fail(formPath, p.error.issues[0].message);
  const d = p.data!;

  // Existing row (for meta and status).
  const existing = id
    ? (await query<{ status: string; published_at: Date | null; meta: Record<string, unknown>; cover_media_id: string | null }>(
        "select status, published_at, meta, cover_media_id from posts where id = $1 and status <> 'deleted'",
        [id],
      ))[0]
    : null;
  if (id && !existing) fail("/admin/content?kind=" + kind, "That post no longer exists.");

  // Cover image upload.
  let coverMediaId = existing?.cover_media_id ?? null;
  if (f.get("removeCover") === "on") coverMediaId = null;
  const cover = f.get("cover");
  if (cover instanceof File && cover.size > 0) {
    const up = await storeUpload(cover, { kind: "image", isPublic: true, ownerUserId: admin.id });
    if (!up.ok) fail(formPath, up.error);
    else coverMediaId = up.id;
  }

  // Paper-specific fields live in meta (same keys as scripts/seed-content.mjs).
  let meta: Record<string, unknown> = existing?.meta ?? {};
  let sortNumber: number | null = null;
  if (kind === "paper") {
    const num = Number(str(f, "paperNumber"));
    if (!Number.isInteger(num) || num < 0) fail(formPath, "The working paper number must be a whole number (0 or more).");
    sortNumber = num;
    let pdfPath = str(f, "pdfPath");
    const pdf = f.get("pdf");
    if (pdf instanceof File && pdf.size > 0) {
      const up = await storeUpload(pdf, { kind: "paper", isPublic: true, ownerUserId: admin.id });
      if (!up.ok) fail(formPath, up.error);
      else pdfPath = `/media/${up.id}`;
    }
    if (pdfPath && !pdfPath.startsWith("/") && !/^https:\/\//.test(pdfPath)) fail(formPath, "The PDF address must start with / or https://");
    const authors = commaList(str(f, "authors"));
    meta = {
      ...meta,
      paperNumber: num,
      authors,
      date: str(f, "paperDate"),
      pdfPath,
      keywords: d.tags,
      forumEdition: str(f, "forumEdition"),
      note: str(f, "note"),
      originalPublication: str(f, "originalPublication"),
      originalUrl: str(f, "originalUrl"),
      researchPeriod: str(f, "researchPeriod"),
      findings: Array.isArray(meta.findings) ? meta.findings : [],
    };
    if (!d.author && authors.length) d.author = authors.join(", ");
    const dup = await query("select 1 from posts where kind = 'paper' and sort_number = $1 and status <> 'deleted' and id::text <> $2", [num, id ?? ""]);
    if (dup.length) fail(formPath, `Working Paper No. ${num} already exists. Choose another number.`);
  } else if (kind === "article") {
    sortNumber = existing ? ((existing.meta?.number as number | undefined) ?? null) : null;
  }

  // Publication state.
  let status = existing?.status ?? "draft";
  let publishedAt: Date | null = existing?.published_at ?? null;
  let action = id ? "post.update" : "post.create";
  if (intent === "publish") {
    status = "published";
    if (!publishedAt || publishedAt > new Date()) publishedAt = new Date();
    action = "post.publish";
  } else if (intent === "schedule") {
    const when = str(f, "scheduleAt");
    const t = when ? new Date(`${when}:00Z`) : null; // the form's time is UTC
    if (!t || Number.isNaN(t.getTime()) || t <= new Date()) fail(formPath, "Choose a future date and time (UTC) to schedule.");
    status = "published";
    publishedAt = t;
    action = "post.schedule";
  } else if (intent === "unpublish") {
    status = "draft";
    action = "post.unpublish";
  }

  let newId = id;
  try {
    if (id) {
      await query(
        `update posts set slug=$1, title=$2, subtitle=$3, summary=$4, body=$5, author=$6, category_id=$7, cover_media_id=$8,
           cover_url=$9, cover_alt=$10, status=$11, published_at=$12, featured=$13, refs=$14, tags=$15, meta=$16,
           sort_number=coalesce($17, sort_number), updated_at=now()
         where id = $18`,
        [d.slug, d.title, d.subtitle, d.summary, d.body, d.author, d.categoryId, coverMediaId, d.coverUrl, d.coverAlt, status, publishedAt,
          d.featured, JSON.stringify(d.refs), JSON.stringify(d.tags), JSON.stringify(meta), sortNumber, id],
      );
    } else {
      const rows = await query<{ id: string }>(
        `insert into posts (kind, slug, title, subtitle, summary, body, author, category_id, cover_media_id, cover_url, cover_alt,
           status, published_at, featured, refs, tags, meta, sort_number, created_by)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) returning id`,
        [kind, d.slug, d.title, d.subtitle, d.summary, d.body, d.author, d.categoryId, coverMediaId, d.coverUrl, d.coverAlt, status, publishedAt,
          d.featured, JSON.stringify(d.refs), JSON.stringify(d.tags), JSON.stringify(meta), sortNumber, admin.id],
      );
      newId = rows[0].id;
    }
  } catch (e) {
    if ((e as { code?: string }).code === "23505") fail(formPath, "Another post of this type already uses that web address (slug). Change it and save again.");
    throw e;
  }

  await logActivity(admin, action, `${kind}: ${d.title} (/${d.slug})`);
  revalidateAll(kind, d.slug);
  const msg =
    intent === "publish" ? "Published." : intent === "schedule" ? "Scheduled." : intent === "unpublish" ? "Unpublished: now a draft." : "Saved.";
  redirect(`/admin/content/${newId}?msg=${encodeURIComponent(msg)}`);
}

/** Soft delete: the post disappears everywhere but the row is kept (so the content import never brings it back). */
export async function deletePost(f: FormData) {
  const admin = await requireAdmin();
  const id = str(f, "id");
  if (str(f, "confirm") !== "DELETE") fail(`/admin/content/${id}/delete`, "Type DELETE in capital letters to confirm.");
  const rows = await query<{ kind: Kind; slug: string; title: string }>(
    "update posts set status = 'deleted', featured = false, updated_at = now() where id = $1 and status <> 'deleted' returning kind, slug, title",
    [id],
  );
  if (!rows[0]) fail("/admin/content", "That post was not found.");
  const r = rows[0];
  await logActivity(admin, "post.delete", `${r.kind}: ${r.title} (/${r.slug})`);
  revalidateAll(r.kind, r.slug);
  redirect(`/admin/content?kind=${r.kind}&msg=${encodeURIComponent(`Deleted “${r.title}”.`)}`);
}
