/**
 * Imports the content that lives in /content (articles, working papers, briefs,
 * the current Research Forum edition) into the database, once.
 * Existing rows are never changed (on conflict do nothing), so edits made in
 * the admin dashboard always win and deleted posts are not brought back.
 */
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

const CONTENT = path.join(process.cwd(), "content");
const PART_CATEGORY = { "understanding-migration": "migration-economics", "central-asia": "central-asian-economies" };
// Dates the files were first published on the site (from the repository history).
const ARTICLES_PUBLISHED = "2026-12-03T11:00:00Z";
const PAPER_PUBLISHED = "2026-11-23T09:00:00Z";

function readDir(sub) {
  const dir = path.join(CONTENT, sub);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => /\.mdx?$/.test(f) && !f.startsWith("_"))
    .map((f) => {
      const { data, content } = matter(fs.readFileSync(path.join(dir, f), "utf8"));
      return { slug: f.replace(/\.mdx?$/, ""), data, body: content };
    });
}
const list = (v) => (Array.isArray(v) ? v.map(String) : typeof v === "string" && v ? v.split(",").map((s) => s.trim()) : []);

export async function seedContent(client) {
  const cats = Object.fromEntries((await client.query("select id, slug from post_categories")).rows.map((r) => [r.slug, r.id]));
  let n = 0;
  for (const a of readDir("articles")) {
    const d = a.data;
    const r = await client.query(
      `insert into posts (kind, slug, title, summary, body, author, category_id, status, published_at, refs, meta, sort_number, featured)
       values ('article',$1,$2,$3,$4,'',$5,'published',$6,$7,$8,$9,$9 <= 2) on conflict (kind, slug) do nothing`,
      [a.slug, String(d.title), String(d.summary ?? ""), a.body, cats[PART_CATEGORY[d.part]] ?? null, ARTICLES_PUBLISHED,
        JSON.stringify(list(d.sources)), JSON.stringify({ part: d.part, number: Number(d.number) }), Number(d.number)],
    );
    n += r.rowCount;
  }
  for (const p of readDir("papers")) {
    const d = p.data;
    const meta = {
      paperNumber: Number(d.paperNumber), authors: list(d.authors), date: String(d.date ?? ""), pdfPath: String(d.pdfPath ?? ""),
      keywords: list(d.keywords), forumEdition: d.forumEdition || "", note: d.note || "", originalPublication: d.originalPublication || "",
      originalUrl: d.originalUrl || "", researchPeriod: d.researchPeriod || "", findings: Array.isArray(d.findings) ? d.findings : [],
    };
    const r = await client.query(
      `insert into posts (kind, slug, title, summary, body, author, category_id, status, published_at, tags, meta, sort_number)
       values ('paper',$1,$2,$3,$4,$5,$6,'published',$7,$8,$9,$10) on conflict (kind, slug) do nothing`,
      [p.slug, String(d.title), String(d.abstract ?? ""), p.body, meta.authors.join(", "), cats["migration-economics"] ?? null,
        PAPER_PUBLISHED, JSON.stringify(meta.keywords), JSON.stringify(meta), meta.paperNumber],
    );
    n += r.rowCount;
  }
  for (const b of readDir("briefs")) {
    const d = b.data;
    const r = await client.query(
      `insert into posts (kind, slug, title, summary, body, author, status, published_at, tags, cover_url, cover_alt)
       values ('brief',$1,$2,$3,$4,$5,'published',$6,$7,$8,$9) on conflict (kind, slug) do nothing`,
      [b.slug, String(d.title), String(d.summary ?? ""), b.body, String(d.author ?? ""), `${d.date}T09:00:00Z`,
        JSON.stringify(list(d.tags)), String(d.coverImage ?? ""), String(d.coverAlt ?? "")],
    );
    n += r.rowCount;
  }

  // The current Research Forum edition (Winter 2026), from content/forum.json.
  const forumFile = path.join(CONTENT, "forum.json");
  if (fs.existsSync(forumFile)) {
    const c = JSON.parse(fs.readFileSync(forumFile, "utf8")).current;
    const steps = (c.steps ?? []).map((s) => `${s.title}: ${s.text}`).join("\n");
    const r = await client.query(
      `insert into forum_editions (slug, name, season, edition_label, theme, intro, dates_text, starts_on, ends_on,
         eligibility, format, instructions, requirements, themes, timeline, rubric, awards, faq, categories, status, submissions_open, is_current)
       values ('winter-2026',$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'[]',$17,'upcoming',false,
         not exists (select 1 from forum_editions where is_current))
       on conflict (slug) do nothing`,
      [c.name, c.season ?? "", c.edition ?? "", "Migration, remittances and Central Asian economies",
        "A student research forum on how migration and remittances shape Central Asia's economy.",
        c.dates ?? "", c.forumDateStart || null, c.forumDateEnd || null, c.eligibility ?? "", c.format ?? "",
        c.howToSubmit ?? "", steps, JSON.stringify(c.themes ?? []), JSON.stringify(c.timeline ?? []), JSON.stringify(c.rubric ?? []),
        JSON.stringify(c.awards ?? []), JSON.stringify(c.themes ?? [])],
    );
    n += r.rowCount;
  }
  return n;
}
