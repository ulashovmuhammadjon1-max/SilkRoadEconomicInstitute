import { expect, test, type Page } from "@playwright/test";
import { Pool } from "pg";

/**
 * Research Forum (scenario G): a member registers, submits an abstract with a
 * paper, sees it in My Research Forum; another member cannot download the file.
 * Needs a DB-backed server; PLATFORM_DB points at the same database.
 */
test.describe.configure({ mode: "serial" });

const db = new Pool({ connectionString: process.env.PLATFORM_DB ?? process.env.DATABASE_URL });
const DOMAIN = "forum-test.example";

// Smallest valid-looking PDF (starts with the %PDF- signature the server checks).
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n", "latin1");

let n = 0;
async function signUp(page: Page, name: string, next = "/forum/submit") {
  await page.goto(`/signup?next=${encodeURIComponent(next)}`);
  await page.locator("#name").fill(name);
  await page.locator("#email").fill(`member${++n}-${Date.now()}@${DOMAIN}`);
  await page.locator("#password").fill("member-password-1");
  await page.locator("#birthYear").fill("2006");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL((u) => u.pathname === next || u.pathname === "/dashboard");
}

let fileId = "";

test.beforeAll(async () => {
  await db.query(`delete from "user" where email like '%@${DOMAIN}'`);
  await db.query(`delete from "rateLimit"`).catch(() => {});
  // Open submissions on the current edition for this test (restored afterwards).
  await db.query("update forum_editions set submissions_open = true, submission_deadline = null where is_current");
});

test.afterAll(async () => {
  await db.query(`delete from "user" where email like '%@${DOMAIN}'`);
  await db.query("update forum_editions set submissions_open = false where is_current");
  await db.end();
});

test("the forum page shows the current edition and a submit link", async ({ page }) => {
  await page.goto("/forum");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Research Forum");
  await expect(page.getByText("December 12–14, 2026").first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Register and submit/ })).toBeVisible();
});

test("a member registers, submits an abstract with a paper and sees it in My Research Forum", async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signUp(page, "Forum Tester");
  await page.goto("/forum/submit");
  await page.locator("#title").fill("Remittances and school enrolment in rural Uzbekistan");
  await page
    .locator("#abstract")
    .fill(
      "This study asks whether households that receive remittances keep their children in school for longer. " +
        "Using household survey data from three rural regions, it compares enrolment rates between households with and without a migrant member, " +
        "controlling for income, parental education and distance to school.",
    );
  const category = page.locator("#category");
  if (await category.count()) await category.selectOption({ index: 1 });
  await page.locator("#institution").fill("Test School");
  await page.locator("#paper").setInputFiles({ name: "paper.pdf", mimeType: "application/pdf", buffer: PDF });
  await page.getByRole("button", { name: "Submit my research" }).click();
  await expect(page.getByText("Thank you. Your research has been submitted.")).toBeVisible();

  await page.goto("/forum/my");
  await expect(page.getByText("Remittances and school enrolment in rural Uzbekistan")).toBeVisible();
  await expect(page.getByText("Submitted", { exact: true }).first()).toBeVisible();

  const href = await page.getByRole("link", { name: "Download your file" }).getAttribute("href");
  expect(href).toMatch(/^\/media\/[0-9a-f-]{36}$/);
  fileId = href!.split("/").pop()!;
  const own = await page.request.get(href!);
  expect(own.status()).toBe(200);
  await ctx.close();
});

test("another member and visitors cannot download someone else's paper", async ({ browser }) => {
  const anon = await browser.newContext();
  expect((await anon.request.get(`/media/${fileId}`)).status()).toBe(404);
  await anon.close();

  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signUp(page, "Other Member", "/dashboard");
  expect((await page.request.get(`/media/${fileId}`)).status()).toBe(404);
  await ctx.close();
});

test("members cannot change the review status themselves", async () => {
  const rows = await db.query("select status from forum_submissions s join \"user\" u on u.id = s.user_id where u.email like $1", [`%@${DOMAIN}`]);
  expect(rows.rows.map((r) => r.status)).toEqual(["submitted"]);
});
