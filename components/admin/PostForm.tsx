import Link from "next/link";
import { savePost } from "@/app/admin/content/actions";
import { btnAccent, btnGhost, btnPrimary, fieldLabel, input } from "./ui";

export type PostFormValues = {
  id?: string;
  kind: "article" | "paper" | "brief";
  title: string;
  slug: string;
  subtitle: string;
  summary: string;
  author: string;
  body: string;
  categoryId: number | null;
  coverMediaId: string | null;
  coverUrl: string;
  coverAlt: string;
  featured: boolean;
  refs: string[];
  tags: string[];
  status: "draft" | "published";
  publishedAt: Date | null;
  meta: Record<string, unknown>;
  sortNumber: number | null;
};

const m = (meta: Record<string, unknown>, k: string) => (meta[k] === undefined || meta[k] === null ? "" : String(meta[k]));

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className={fieldLabel}>
        {label}
      </label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="mt-1 text-xs text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Create/edit form for articles, working papers and briefs. All checks happen again on the server. */
export function PostForm({ v, categories }: { v: PostFormValues; categories: { id: number; name: string }[] }) {
  const isPaper = v.kind === "paper";
  const now = new Date();
  const scheduled = v.status === "published" && v.publishedAt && v.publishedAt > now;
  const live = v.status === "published" && !scheduled;
  const scheduleDefault = scheduled && v.publishedAt ? v.publishedAt.toISOString().slice(0, 16) : "";
  const coverPreview = v.coverMediaId ? `/media/${v.coverMediaId}` : v.coverUrl;

  return (
    <form action={savePost} className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
      {v.id ? <input type="hidden" name="id" value={v.id} /> : null}
      <input type="hidden" name="kind" value={v.kind} />

      <div className="space-y-5">
        <Field id="title" label="Title">
          <input id="title" name="title" required minLength={2} maxLength={220} defaultValue={v.title} className={`${input} font-serif text-xl`} />
        </Field>
        <Field id="slug" label="Web address (slug)" hint="Leave empty to create it from the title. Lower-case letters, numbers and hyphens.">
          <input id="slug" name="slug" defaultValue={v.slug} pattern="[a-z0-9][a-z0-9\-]{1,120}" aria-describedby="slug-hint" className={`${input} font-mono`} />
        </Field>
        <Field id="subtitle" label="Subtitle">
          <input id="subtitle" name="subtitle" maxLength={300} defaultValue={v.subtitle} className={input} />
        </Field>
        <Field id="summary" label={isPaper ? "Abstract" : "Summary"} hint="Shown on cards, in search and in link previews.">
          <textarea id="summary" name="summary" rows={4} maxLength={1500} defaultValue={v.summary} aria-describedby="summary-hint" className={input} />
        </Field>
        <Field
          id="body"
          label="Text"
          hint="Markdown: ## headings, **bold**, [links](https://…), lists, tables, > quotes, and images ![description](/media/…). Use Preview to check the result."
        >
          <textarea id="body" name="body" rows={24} defaultValue={v.body} aria-describedby="body-hint" className={`${input} font-mono text-[0.85rem] leading-relaxed`} />
        </Field>
        <Field id="refs" label="References" hint="One reference per line. Shown at the end of the page.">
          <textarea id="refs" name="refs" rows={5} defaultValue={v.refs.join("\n")} aria-describedby="refs-hint" className={`${input} text-[0.85rem]`} />
        </Field>

        {isPaper ? (
          <fieldset className="space-y-4 border border-cream-300 bg-white p-4">
            <legend className="px-1 font-serif text-xl text-navy">Working paper details</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="paperNumber" label="Paper number">
                <input id="paperNumber" name="paperNumber" type="number" min={0} required defaultValue={v.sortNumber ?? ""} className={input} />
              </Field>
              <Field id="paperDate" label="Date shown" hint="e.g. 2026 or 2026-12-20">
                <input id="paperDate" name="paperDate" defaultValue={m(v.meta, "date")} className={input} />
              </Field>
            </div>
            <Field id="authors" label="Authors" hint="Separate names with commas.">
              <input id="authors" name="authors" defaultValue={Array.isArray(v.meta.authors) ? (v.meta.authors as string[]).join(", ") : ""} className={input} />
            </Field>
            <Field id="pdfPath" label="PDF address" hint="Either keep an existing address (e.g. /papers/srei-wp-000.pdf) or upload a new PDF below.">
              <input id="pdfPath" name="pdfPath" defaultValue={m(v.meta, "pdfPath")} className={`${input} font-mono`} />
            </Field>
            <Field id="pdf" label="Upload PDF" hint="PDF, up to 4 MB. Replaces the address above.">
              <input id="pdf" name="pdf" type="file" accept="application/pdf" className="block text-sm" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="researchPeriod" label="Research period">
                <input id="researchPeriod" name="researchPeriod" defaultValue={m(v.meta, "researchPeriod")} className={input} />
              </Field>
              <Field id="forumEdition" label="Forum edition">
                <input id="forumEdition" name="forumEdition" defaultValue={m(v.meta, "forumEdition")} className={input} />
              </Field>
              <Field id="originalPublication" label="Original publication">
                <input id="originalPublication" name="originalPublication" defaultValue={m(v.meta, "originalPublication")} className={input} />
              </Field>
              <Field id="originalUrl" label="Link to original publication">
                <input id="originalUrl" name="originalUrl" type="url" defaultValue={m(v.meta, "originalUrl")} className={input} />
              </Field>
            </div>
            <Field id="note" label="Note">
              <input id="note" name="note" defaultValue={m(v.meta, "note")} className={input} />
            </Field>
          </fieldset>
        ) : null}
      </div>

      <aside className="space-y-5">
        <div className="border border-cream-300 bg-white p-4">
          <p className="font-mono text-label uppercase tracking-[0.12em] text-ink-muted">Status</p>
          <p className="mt-1 font-serif text-2xl text-navy">{live ? "Published" : scheduled ? "Scheduled" : "Draft"}</p>
          {scheduled && v.publishedAt ? <p className="text-xs text-ink-muted">Goes live {v.publishedAt.toISOString().slice(0, 16).replace("T", " ")} UTC</p> : null}
          <div className="mt-4 flex flex-col gap-2">
            <button type="submit" name="intent" value="save" className={btnGhost}>
              {live ? "Save changes" : "Save draft"}
            </button>
            {!live ? (
              <button type="submit" name="intent" value="publish" className={btnPrimary}>
                Publish now
              </button>
            ) : (
              <button type="submit" name="intent" value="unpublish" className={btnGhost}>
                Unpublish (back to draft)
              </button>
            )}
          </div>
          <div className="mt-4 border-t border-cream-300 pt-4">
            <label htmlFor="scheduleAt" className={fieldLabel}>
              Schedule (UTC)
            </label>
            <input id="scheduleAt" name="scheduleAt" type="datetime-local" defaultValue={scheduleDefault} className={input} />
            <button type="submit" name="intent" value="schedule" className={`${btnAccent} mt-2 w-full`}>
              Schedule
            </button>
          </div>
          {v.id ? (
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-cream-300 pt-4 text-sm">
              <Link href={`/admin/content/${v.id}/preview`} className="link">
                Preview
              </Link>
              <Link href={`/admin/content/${v.id}/delete`} className="text-rust underline">
                Delete…
              </Link>
            </div>
          ) : null}
        </div>

        <div className="space-y-4 border border-cream-300 bg-white p-4">
          <Field id="author" label={isPaper ? "Byline" : "Author"} hint={isPaper ? "Leave empty to use the authors listed below." : "Leave empty to show “Silk Road Economic Institute”."}>
            <input id="author" name="author" defaultValue={v.author} maxLength={300} aria-describedby="author-hint" className={input} />
          </Field>
          <Field id="categoryId" label="Category">
            <select id="categoryId" name="categoryId" defaultValue={v.categoryId ?? ""} className={input}>
              <option value="">No category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field id="tags" label={isPaper ? "Keywords" : "Tags"} hint="Separate with commas.">
            <input id="tags" name="tags" defaultValue={v.tags.join(", ")} aria-describedby="tags-hint" className={input} />
          </Field>
          <label className="flex items-center gap-2 text-sm text-navy">
            <input type="checkbox" name="featured" defaultChecked={v.featured} className="h-4 w-4 accent-[#16A6A1]" />
            Featured (shown first on the home page and dashboards)
          </label>
        </div>

        <div className="space-y-4 border border-cream-300 bg-white p-4">
          <p className="font-medium text-navy">Cover image</p>
          {coverPreview ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={coverPreview} alt="" className="aspect-[16/10] w-full object-cover" />
              {v.coverMediaId ? (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="removeCover" className="h-4 w-4" /> Remove uploaded image
                </label>
              ) : null}
            </>
          ) : null}
          <Field id="cover" label="Upload image" hint="PNG, JPG or WebP, up to 2 MB.">
            <input id="cover" name="cover" type="file" accept="image/png,image/jpeg,image/webp" className="block w-full text-sm" />
          </Field>
          <Field id="coverUrl" label="…or image address">
            <input id="coverUrl" name="coverUrl" defaultValue={v.coverUrl} className={`${input} font-mono`} />
          </Field>
          <Field id="coverAlt" label="Image description (for screen readers)">
            <input id="coverAlt" name="coverAlt" defaultValue={v.coverAlt} maxLength={300} className={input} />
          </Field>
        </div>
      </aside>
    </form>
  );
}
