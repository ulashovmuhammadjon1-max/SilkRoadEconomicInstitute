import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { Pool } from "pg";

/**
 * Scenarios A–E: visitor, new member, returning member, administrator, and a
 * normal member trying to reach the admin area. Needs a DB-backed server.
 */
test.describe.configure({ mode: "serial" });

const db = new Pool({ connectionString: process.env.PLATFORM_DB ?? process.env.DATABASE_URL });
const DOMAIN = "member-test.example";
const OWNER = "ulashovmuhammadjon1@gmail.com";
const ADMIN_PASSWORD = process.env.ORGANIZER_PASSWORD ?? "organizer-test-password-1";
const ARTICLE = "/articles/01-the-decision-to-leave-why-people-migrate";

const member = { name: "Aziza Karimova", email: `aziza-${Date.now()}@${DOMAIN}`, password: "member-password-1" };

async function signUp(page: Page, u: { name: string; email: string; password: string }, next?: string) {
  await page.goto(next ? `/signup?next=${encodeURIComponent(next)}` : "/signup");
  await page.locator("#name").fill(u.name);
  await page.locator("#email").fill(u.email);
  await page.locator("#password").fill(u.password);
  await page.locator("#birthYear").fill("2004");
  await page.getByRole("button", { name: "Create account" }).click();
}

/** Waits for page-enter animations to finish (contrast checks are meaningless mid-fade). */
async function settled(page: Page) {
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/signin");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function cleanup() {
  await db.query(`delete from "user" where email like '%@${DOMAIN}' or email = $1`, [OWNER]);
  await db.query(`delete from posts where slug like 'e2e-%'`);
  await db.query(`delete from admin_users where not is_owner`);
  await db.query(`delete from site_announcements where title like 'E2E %'`);
  await db.query(`delete from "rateLimit"`).catch(() => {});
  await db.query(`delete from rate_limits`).catch(() => {});
}

test.beforeAll(cleanup);
test.afterAll(async () => {
  await cleanup();
  await db.end();
});

/* ---------- A. Visitor ---------- */

test("A. visitors see the public site, the full navigation and public event pages", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main" });
  for (const label of ["Home", "Working Papers", "Weekly Briefs", "Articles", "Research Forum", "Case Competition", "About", "Contact"]) {
    await expect(nav.getByRole("link", { name: label, exact: true })).toBeVisible();
  }
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Notifications/ })).toHaveCount(0);

  await page.goto("/articles");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Articles");
  await expect(page.getByRole("heading", { name: "Categories" })).toBeVisible();
  await page.getByLabel("Search articles").fill("remittances");
  await expect(page.getByText(/of 45 articles/)).toBeVisible();
  await page.getByLabel("Search articles").fill("zzzzqqq");
  await expect(page.getByText("No articles match")).toBeVisible();

  await page.goto(ARTICLE);
  await expect(page.locator("main").getByText("Silk Road Economic Institute").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in to save" }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Related articles" })).toBeVisible();

  expect((await page.request.get("/competition")).status()).toBe(200);
  expect((await page.request.get("/forum")).status()).toBe(200);
  const index = await (await page.request.get("/search-index.json")).json();
  const kinds = new Set(index.map((d: { kind: string }) => d.kind));
  for (const k of ["Article", "Working Paper", "Research Forum", "Case Competition"]) expect(kinds.has(k)).toBe(true);

  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/signin\?next=%2Fdashboard/);
  expect((await page.request.get("/admin")).status()).toBe(404);
  expect((await page.request.get("/admin/verify")).status()).toBe(404);
});

/* ---------- B. New member ---------- */

test("B. a new member signs up in one step and lands on the member dashboard", async ({ page }) => {
  await signUp(page, member);
  await page.waitForURL(/\/dashboard\?welcome=1/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Welcome, Aziza");
  await expect(page.getByText("Your account is ready. Where would you like to start?")).toBeVisible();
  // Scholarly-style choices instead of research lists.
  const go = page.locator("section", { has: page.getByRole("heading", { name: "Where would you like to go?" }) });
  for (const name of ["Articles", "Research Forum", "Case Competition", "Saved library", "Notifications", "Account settings"]) {
    await expect(go.getByRole("link", { name: new RegExp(`^${name}`) })).toBeVisible();
  }
  await expect(go.getByRole("link", { name: /^Articles/ })).toHaveAttribute("href", "/dashboard/articles");
  await expect(page.locator("main")).not.toContainText("Working paper");
  await expect(page.locator("main")).not.toContainText("Weekly brief");
  await expect(page.getByRole("link", { name: "Admin dashboard" })).toHaveCount(0);
  // Sidebar
  const side = page.getByRole("navigation", { name: "Member" }).first();
  await expect(side.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("Nothing here yet, and that is fine.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Upcoming", exact: true })).toBeVisible();
  await expect(page.getByText("Winter 2026 Research Forum").first()).toBeVisible();
  // No personal details in the header.
  await expect(page.locator("header").first()).not.toContainText(member.email);

  await settled(page);

  const results = await new AxeBuilder({ page: page as never }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
});

test("B. the notification bell shows the welcome notification and marks it read", async ({ page }) => {
  await signIn(page, member.email, member.password);
  await page.waitForURL(/\/dashboard/);
  await expect(page.getByTestId("unread-dot")).toBeVisible();
  await page.getByRole("button", { name: /Notifications, 1 unread/ }).click();
  const panel = page.locator("#notification-panel");
  await expect(panel.getByText("Welcome to the Silk Road Economic Institute")).toBeVisible();
  await panel.getByRole("button", { name: "Mark all read" }).click();
  await expect(page.getByTestId("unread-dot")).toHaveCount(0);
  // Closes on outside click.
  await page.locator("main").click({ position: { x: 5, y: 5 } });
  await expect(panel).toHaveCount(0);
});

test("B. the account menu has the right items and closes on outside click and on selection", async ({ page }) => {
  await signIn(page, member.email, member.password);
  await page.waitForURL(/\/dashboard/);
  await page.getByRole("button", { name: "Account menu" }).click();
  const menu = page.getByRole("menu");
  for (const item of ["My dashboard", "Account settings", "Notifications", "Saved articles", "Sign out"]) {
    await expect(menu.getByRole("menuitem", { name: item })).toBeVisible();
  }
  await page.locator("main").click({ position: { x: 5, y: 5 } });
  await expect(menu).toHaveCount(0);
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Account settings" }).click();
  await page.waitForURL(/\/account\/settings/);
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Account settings");
});

test("B. settings save personal details and notification preferences to the database", async ({ page }) => {
  await signIn(page, member.email, member.password);
  await page.waitForURL(/\/dashboard/);
  await page.goto("/account/settings");
  await page.waitForLoadState("networkidle");
  await settled(page);
  await expect(page.locator("#account").getByText(member.email)).toBeVisible();
  await page.locator("#institution").fill("Tashkent State University of Economics");
  await page.locator("#country").selectOption("UZ");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.locator("#notifyResearch").uncheck();
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByText("Preferences saved.")).toBeVisible();

  const p = await db.query(`select p.institution, p.country, s.notify_research from profiles p join "user" u on u.id = p.user_id
    left join member_settings s on s.user_id = u.id where u.email = $1`, [member.email]);
  expect(p.rows[0]).toEqual({ institution: "Tashkent State University of Economics", country: "UZ", notify_research: false });
  // The /account page is gone: it now goes to the dashboard.
  await page.goto("/account");
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("B. saving an article puts it in the library and on the dashboard; removing it works", async ({ page }) => {
  await signIn(page, member.email, member.password);
  await page.waitForURL(/\/dashboard/);
  await page.goto(ARTICLE);
  const save = page.getByRole("button", { name: "Save", exact: true }).first();
  await save.click();
  await expect(page.getByRole("button", { name: "Saved" }).first()).toBeVisible();
  await page.waitForTimeout(1800); // view is recorded after a short delay

  await page.goto("/saved");
  await expect(page.getByRole("link", { name: "The Decision to Leave: Why People Migrate" })).toBeVisible();
  await page.goto("/dashboard");
  const articlesCard = page.locator("main").getByRole("link", { name: /^Articles/ });
  await expect(articlesCard).toContainText("Continue reading");
  await expect(articlesCard).toContainText("The Decision to Leave");
  await expect(page.locator("main").getByRole("link", { name: /^Saved library/ })).toContainText("1 saved");

  await page.goto("/saved");
  await page.getByRole("button", { name: /Remove/ }).click();
  await expect(page.getByText("Nothing saved yet")).toBeVisible();
});

/* ---------- C. Returning member ---------- */

test("B. Articles, Research Forum and Case Competition open inside the member area", async ({ page }) => {
  await signIn(page, member.email, member.password);
  await page.waitForURL(/\/dashboard/);
  const side = page.getByRole("navigation", { name: "Member" }).first();

  await side.getByRole("link", { name: "Articles" }).click();
  await expect(page).toHaveURL(/\/dashboard\/articles$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Articles");
  await expect(side.getByRole("link", { name: "Articles" })).toHaveAttribute("aria-current", "page");
  await page.getByPlaceholder("Title, author, topic or keyword").fill("decision to leave");
  await page.locator("#browse").getByRole("link", { name: "The Decision to Leave: Why People Migrate" }).click();
  await expect(page).toHaveURL(/\/dashboard\/articles\/[a-z0-9-]+$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The Decision to Leave: Why People Migrate");
  await expect(side).toBeVisible(); // still in the member area, no public hero
  await expect(page.locator("header[data-site-header]")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /All articles/ }).first()).toHaveAttribute("href", "/dashboard/articles");

  await side.getByRole("link", { name: "Research Forum" }).click();
  await expect(page).toHaveURL(/\/dashboard\/forum$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Research Forum");
  await expect(page.getByRole("heading", { name: "Winter 2026 Research Forum" })).toBeVisible();
  const tabs = page.getByRole("tablist", { name: "Edition details" });
  await tabs.getByRole("tab", { name: "Questions" }).click();
  await expect(page.getByText("Do I need an account?")).toBeVisible();

  await side.getByRole("link", { name: "Case Competition" }).click();
  await expect(page).toHaveURL(/\/dashboard\/competition$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Case Competition");
  await page.getByRole("tab", { name: "Who can take part" }).click();
  await expect(page.getByText("Teams of exactly three.", { exact: false })).toBeVisible();

  await settled(page);

  const results = await new AxeBuilder({ page: page as never }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
  await page.goto("/dashboard/forum");
  await settled(page);
  const r2 = await new AxeBuilder({ page: page as never }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(r2.violations.map((v) => v.id)).toEqual([]);
  await page.goto("/dashboard/articles");
  await settled(page);
  const r3 = await new AxeBuilder({ page: page as never }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(r3.violations.map((v) => v.id)).toEqual([]);
});

test("C. a returning member signs in to the dashboard and can change the password", async ({ page }) => {
  await signIn(page, member.email, member.password);
  await page.waitForURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Welcome back, Aziza");
  await expect(page.getByText("What would you like to work on today?")).toBeVisible();
  await page.goto("/account/settings#security");
  await page.waitForLoadState("networkidle");
  await settled(page);
  await page.locator("#currentPassword").fill(member.password);
  await page.locator("#newPassword").fill("member-password-2");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Password changed.")).toBeVisible();
  member.password = "member-password-2";

  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await page.waitForURL((u) => u.pathname === "/");
  await signIn(page, member.email, member.password);
  await page.waitForURL(/\/dashboard$/);
});

/* ---------- E. Non-admin tries the admin area ---------- */

test("E. a normal member cannot reach the admin area, even with the step-up page", async ({ page }) => {
  await signIn(page, member.email, member.password);
  await page.waitForURL(/\/dashboard/);
  for (const path of ["/admin", "/admin/verify", "/admin/users", "/admin/content?kind=article", "/admin/activity"]) {
    expect((await page.request.get(path)).status(), path).toBe(404);
  }
  await expect(page.getByRole("link", { name: "Admin dashboard" })).toHaveCount(0);
  // A forged "role" cookie changes nothing.
  await page.context().addCookies([{ name: "role", value: "admin", url: "http://localhost:3250" }, { name: "srei.admin", value: "1", url: "http://localhost:3250" }]);
  expect((await page.request.get("/admin")).status()).toBe(404);
});

/* ---------- D. Administrator ---------- */

async function ownerPage(browser: Browser) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const count = await db.query(`select 1 from "user" where email = $1`, [OWNER]);
  if (count.rowCount) await signIn(page, OWNER, "owner-password-1");
  else await signUp(page, { name: "Owner", email: OWNER, password: "owner-password-1" });
  await page.waitForURL(/\/dashboard/);
  return { ctx, page };
}

test("D. the owner must pass the step-up before the admin dashboard opens", async ({ browser }) => {
  const { ctx, page } = await ownerPage(browser);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/verify/);
  await page.getByLabel("Your password").fill("wrong-password-123");
  await page.getByRole("button", { name: "Continue to the dashboard" }).click();
  await expect(page.getByText("That password is not correct.")).toBeVisible();
  await page.goto("/admin/verify");
  await page.getByLabel("Your password").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Continue to the dashboard" }).click();
  await page.waitForURL((u) => u.pathname === "/admin");
  await expect(page.getByText(/Users/).first()).toBeVisible();
  const log = await db.query(`select action, result from activity_log where actor_email = $1 order by id`, [OWNER]);
  expect(log.rows.map((r) => `${r.action}:${r.result}`)).toEqual(expect.arrayContaining(["admin.step_up:denied", "admin.step_up:ok"]));
  await ctx.close();
});

test("D. drafts stay private; publishing makes an article public; deleting needs confirmation", async ({ browser }) => {
  const { ctx, page } = await ownerPage(browser);
  await page.goto("/admin");
  if (page.url().includes("/admin/verify")) {
    await page.getByLabel("Your password").fill(ADMIN_PASSWORD);
    await page.getByRole("button", { name: "Continue to the dashboard" }).click();
    await page.waitForURL((u) => u.pathname === "/admin");
  }
  await page.goto("/admin/content/new?kind=article");
  await page.locator("#title").fill("E2E Exchange rates and household budgets");
  await page.locator("#slug").fill("e2e-exchange-rates");
  await page.locator("#summary").fill("A test article created by the end-to-end suite.");
  await page.locator("#body").fill("## Why it matters\n\nWhen the som weakens, imported goods cost more.");
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.waitForURL(/\/admin\/content\/[0-9a-f-]{36}/);
  const id = page.url().match(/content\/([0-9a-f-]{36})/)![1];

  const anon = await browser.newContext();
  expect((await anon.request.get("/articles/e2e-exchange-rates")).status()).toBe(404);

  await page.goto(`/admin/content/${id}/preview`);
  await expect(page.getByText("When the som weakens")).toBeVisible();

  await page.goto(`/admin/content/${id}`);
  await page.getByRole("button", { name: "Publish now" }).click();
  await expect(page.getByRole("button", { name: /Unpublish/ })).toBeVisible();
  const pub = await anon.request.get("/articles/e2e-exchange-rates");
  expect(pub.status()).toBe(200);
  expect(await pub.text()).toContain("E2E Exchange rates and household budgets");

  await page.goto(`/admin/content/${id}/delete`);
  await page.locator("#confirm").fill("nope");
  await page.getByRole("button", { name: "Delete permanently" }).click();
  expect((await db.query("select status from posts where id = $1", [id])).rows[0].status).toBe("published");
  await page.goto(`/admin/content/${id}/delete`);
  await page.locator("#confirm").fill("DELETE");
  await page.getByRole("button", { name: "Delete permanently" }).click();
  await page.waitForURL(/\/admin\/content\?kind=article/);
  expect((await anon.request.get("/articles/e2e-exchange-rates")).status()).toBe(404);
  await anon.close();
  await ctx.close();
});

test("D. an announcement with notification reaches members; suspending a member signs them out", async ({ browser }) => {
  const { ctx, page } = await ownerPage(browser);
  await page.goto("/admin/announcements");
  if (page.url().includes("/admin/verify")) {
    await page.getByLabel("Your password").fill(ADMIN_PASSWORD);
    await page.getByRole("button", { name: "Continue to the dashboard" }).click();
    await page.waitForURL((u) => u.pathname === "/admin");
    await page.goto("/admin/announcements");
  }
  await page.locator("#a-title").fill("E2E Forum keynote time confirmed");
  await page.locator("#a-body").fill("Details are on the forum page.");
  await page.locator("#a-link").fill("/forum");
  await page.locator('input[name="notify"]').check();
  await page.getByRole("button", { name: "Publish announcement" }).click();
  await expect(page.getByText("E2E Forum keynote time confirmed").first()).toBeVisible();

  const m = await browser.newContext();
  const mp = await m.newPage();
  await signIn(mp, member.email, member.password);
  await mp.waitForURL(/\/dashboard/);
  await expect(mp.getByText("E2E Forum keynote time confirmed").first()).toBeVisible();
  await mp.goto("/notifications");
  await expect(mp.getByText("E2E Forum keynote time confirmed")).toBeVisible();

  await page.goto(`/admin/users?q=${encodeURIComponent(member.email)}`);
  await page.getByRole("button", { name: "Suspend" }).click();
  await expect(page.getByRole("button", { name: "Reactivate" })).toBeVisible();
  await mp.goto("/dashboard");
  await expect(mp).toHaveURL(/\/signin/);
  await signIn(mp, member.email, member.password);
  await expect(mp.getByText(/suspended/i)).toBeVisible();

  await page.getByRole("button", { name: "Reactivate" }).click();
  await expect(page.getByRole("button", { name: "Suspend" })).toBeVisible();
  await m.close();
  await ctx.close();
});

/* ---------- Mobile ---------- */

test("mobile @mobile: menu shows member links and the dashboard has no horizontal scroll", async ({ page }) => {
  await signUp(page, { name: "Mobile Member", email: `mobile-${Date.now()}@${DOMAIN}`, password: "member-password-1" });
  await page.waitForURL(/\/dashboard/);
  const sw = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(sw).toBeLessThanOrEqual(1);
  await page.getByRole("button", { name: "Open menu" }).click();
  const drawer = page.locator("#member-drawer");
  await expect(drawer.getByRole("link", { name: "Case Competition" })).toBeVisible();
  await expect(drawer.getByRole("link", { name: "Articles" })).toBeVisible();
  await expect(drawer.getByRole("link", { name: "Settings" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  for (const path of ["/articles", "/account/settings", "/saved", "/notifications", "/forum", "/competition"]) {
    await page.goto(path);
    const w = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(w, path).toBeLessThanOrEqual(1);
  }
});

/* ---------- F. Administrators manage other administrators ---------- */

test("F. an admin adds another admin, who opens the dashboard from the account menu with their own password; then removes them", async ({ browser }) => {
  const { ctx, page } = await ownerPage(browser);
  await page.goto("/admin/verify");
  await page.getByLabel("Your password").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Continue to the dashboard" }).click();
  await page.waitForURL((u) => u.pathname === "/admin");

  // Owner's avatar menu shows the admin link.
  await page.goto("/articles");
  await page.getByRole("button", { name: "Account menu" }).click();
  await expect(page.getByRole("menuitem", { name: "Admin dashboard" })).toHaveAttribute("href", "/admin");

  // Unknown email is refused; existing account is added.
  await page.goto("/admin/admins");
  await page.getByLabel("Email of an existing SREI account").fill(`nobody-${Date.now()}@${DOMAIN}`);
  await page.getByRole("button", { name: "Make administrator" }).click();
  await expect(page.getByText(/No SREI account uses that email/)).toBeVisible();
  await page.getByLabel("Email of an existing SREI account").fill(member.email);
  await page.getByRole("button", { name: "Make administrator" }).click();
  await expect(page.getByText(/is now an administrator/)).toBeVisible();
  const table = page.getByRole("region", { name: "Administrators" });
  await expect(page.locator(`tr[data-admin="${OWNER}"]`)).toContainText("Cannot be removed");
  await expect(page.locator(`tr[data-admin="${member.email}"]`)).toBeVisible();

  // The new admin: link in the account menu, step-up with their OWN password (not the shared one).
  const m = await browser.newContext();
  const mp = await m.newPage();
  await signIn(mp, member.email, member.password);
  await mp.waitForURL(/\/dashboard/);
  await mp.getByRole("button", { name: "Account menu" }).click();
  await mp.getByRole("menuitem", { name: "Admin dashboard" }).click();
  await mp.waitForURL(/\/admin\/verify/);
  await mp.getByLabel("Your password").fill("not-my-password-1");
  await mp.getByRole("button", { name: "Continue to the dashboard" }).click();
  await expect(mp.getByText("That password is not correct.")).toBeVisible();
  await mp.goto("/admin/verify");
  await mp.waitForLoadState("networkidle");
  await mp.getByLabel("Your password").fill(member.password);
  await mp.getByRole("button", { name: "Continue to the dashboard" }).click();
  await mp.waitForURL((u) => u.pathname === "/admin");
  // The new admin cannot remove the owner (no button, and the action refuses).
  await mp.goto("/admin/admins");
  await expect(mp.locator(`tr[data-admin="${OWNER}"]`).getByRole("button")).toHaveCount(0);

  // Owner removes the new admin; their access ends at once.
  await page.goto("/admin/admins");
  await page.locator(`tr[data-admin="${member.email}"]`).getByRole("button", { name: "Remove access" }).click();
  await expect(page.getByText(/is no longer an administrator/)).toBeVisible();
  expect((await mp.request.get("/admin")).status()).toBe(404);
  const log = await db.query(`select action from activity_log where action in ('admin.grant','admin.revoke') and record = $1`, [member.email]);
  expect(log.rows.map((r) => r.action).sort()).toEqual(["admin.grant", "admin.revoke"]);
  await m.close();
  await ctx.close();
});
