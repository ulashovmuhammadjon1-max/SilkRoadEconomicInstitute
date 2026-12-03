import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { Pool } from "pg";

/**
 * The whole competition, end to end, in order: registration → teammates →
 * access code → live case with timer → collaboration → submission →
 * judging → results → certificates. Runs serially against a throwaway DB.
 */
test.describe.configure({ mode: "serial" });

const db = new Pool({ connectionString: process.env.DATABASE_URL });
const ORG_PASSWORD = process.env.ORGANIZER_PASSWORD ?? "";
// 1×1 transparent PNG, used as a test signature.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

async function wipe() {
  await db.query(
    "truncate comp_certificates, comp_scores, comp_submissions, comp_workspaces, comp_announcements, comp_sessions, comp_members, comp_teams, comp_judges, comp_people, comp_images restart identity cascade",
  );
  await db.query(
    `update comp_settings set access_code_hash = null, code_active = false, code_required = true, status = 'setup', results_finalized = false,
       results_published = false, registration_open = true, require_approval = false, max_teams = 10,
       criteria = '[{"key":"understanding","label":"Understanding of the economic problem","max":20},{"key":"reasoning","label":"Economic reasoning and analytical depth","max":25},{"key":"feasibility","label":"Feasibility of proposed policies","max":25},{"key":"creativity","label":"Creativity and originality","max":15},{"key":"presentation","label":"Presentation and communication","max":15}]'`,
  );
  await db.query("update comp_rounds set stage = 'locked', timer_ends_at = null, paused_remaining_ms = null, presentation_ends_at = null");
  await db.query("delete from rate_limits where key like 'comp-%'");
  await db.query(`delete from "user" where email like '%@comp-test.example'`);
  await db.query(`delete from "rateLimit"`);
}

const ctx: Record<string, BrowserContext> = {};
const pages: Record<string, Page> = {};
async function open(browser: Browser, name: string) {
  ctx[name] = await browser.newContext();
  pages[name] = await ctx[name].newPage();
  pages[name].on("dialog", (d) => d.accept());
  return pages[name];
}

let n = 0;
/** Creates an SREI account in one step (no email confirmation) and lands on `next`. */
async function signUp(page: Page, name: string, next = "/competition/register") {
  await page.goto(`/signup?next=${encodeURIComponent(next)}`);
  await page.locator("#name").fill(name);
  await page.locator("#email").fill(`student${++n}-${Date.now()}@comp-test.example`);
  await page.locator("#password").fill("student-password-1");
  await page.locator("#birthYear").fill("2006");
  await page.getByRole("button", { name: "Create account" }).click();
  const target = new URL(next, "http://x").pathname;
  await page.waitForURL((u) => u.pathname === target);
}

async function register(page: Page, team: string, members: [string, string, string], leader: 1 | 2 | 3 = 1) {
  await signUp(page, members[0]);
  await expect(page.getByLabel("Your full name")).toHaveValue(members[0]); // prefilled from the account
  await page.getByLabel("Team name").fill(team);
  await page.getByLabel("Grade").fill("11");
  await page.getByLabel("Your full name").fill(members[0]);
  await page.getByLabel("Team member 2").fill(members[1]);
  await page.getByLabel("Team member 3").fill(members[2]);
  await page.locator(`label[for="leader-${leader}"]`).click();
  await page.getByRole("button", { name: /Register & enter dashboard/ }).click();
}

async function state(page: Page) {
  const r = await page.request.get("/api/competition/state");
  expect(r.ok()).toBeTruthy();
  return r.json();
}

test.beforeAll(async () => {
  expect(ORG_PASSWORD.length, "ORGANIZER_PASSWORD must be set").toBeGreaterThanOrEqual(10);
  await wipe();
});

test.afterAll(async () => {
  for (const c of Object.values(ctx)) await c.close().catch(() => {});
  await wipe(); // leave no test data behind
  await db.end();
});

test("visitors see the public competition page; registering needs an account", async ({ page }) => {
  await page.goto("/competition");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByTestId("comp-status")).toHaveText("Registration open");
  await expect(page.getByRole("link", { name: /Create an account to register/ }).first()).toHaveAttribute("href", /\/signup\?next=%2Fcompetition%2Fregister|\/signup\?next=\/competition\/register/);
  // Judging criteria come from the organizer's settings.
  await expect(page.getByTestId("criteria-list").locator("li")).toHaveCount(5);
  const text = await page.locator("main").innerText();
  expect(text).not.toMatch(/\[[^\]]{2,60}\]/);
  expect(text).not.toMatch(/coming soon/i);
  await expect(page.getByText("Muhammadjon Ulashov")).toBeVisible();
  await expect(page.getByText("Founder and Organizer").first()).toBeVisible();
  // Participant pages still need an account.
  for (const url of ["/competition/register", "/competition/team"]) {
    await page.goto(url);
    await expect(page, url).toHaveURL(/\/signup\?next=/);
  }
  // Results are public, but only once published.
  await page.goto("/competition/results");
  await expect(page.getByRole("heading", { name: "Results are being reviewed." })).toBeVisible();
  // Organizer and judge logins stay reachable.
  await page.goto("/competition/organizer/login");
  await expect(page.getByLabel("Organizer password")).toBeVisible();
});

test("after sign-up the call to action changes to registering", async ({ browser }) => {
  const page = await open(browser, "viewer");
  await signUp(page, "Viewer Student", "/competition");
  await expect(page.getByRole("link", { name: /Register your team/ }).first()).toBeVisible();
});

test("1–4 · register with no verification and land on the private dashboard", async ({ browser }) => {
  const a = await open(browser, "a1");
  await register(a, "Silk Traders", ["Aziza Karimova", "Bekzod Rakhimov", "Dilnoza Yusupova"], 1);
  await expect(a).toHaveURL(/\/competition\/team\?welcome=1/);
  await expect(a.getByText("Silk Traders").first()).toBeVisible();
  await expect(a.getByTestId("team-code")).toHaveText(/^SREI-\d{3}$/);
  // Nothing to confirm: the team exists and is active immediately.
  const { rows } = await db.query("select status from comp_teams where name = 'Silk Traders'");
  expect(rows[0].status).toBe("registered");
});

test("5 · duplicate team names are rejected (case and spaces ignored)", async ({ browser }) => {
  const x = await open(browser, "dup");
  await register(x, "  silk   TRADERS ", ["Person One", "Person Two", "Person Three"]);
  await expect(x.locator("p[role=alert]")).toContainText("already taken");
  await expect(x).toHaveURL(/\/competition\/register/);
});

test("6 · duplicate member names inside a team are rejected", async ({ browser }) => {
  const x = await open(browser, "dupm");
  await register(x, "Twin Team", ["Same Name", "Same Name", "Other Person"]);
  await expect(x).toHaveURL(/\/competition\/register/);
  const { rows } = await db.query("select count(*)::int c from comp_teams where name = 'Twin Team'");
  expect(rows[0].c).toBe(0);
});

test("7 · teammates join by invite link; a team never has more than three members", async ({ browser }) => {
  const { rows } = await db.query("select id, join_key from comp_teams where name = 'Silk Traders'");
  const link = `/competition/join/${rows[0].id}?k=${rows[0].join_key}`;
  const b = await open(browser, "a2");
  await signUp(b, "Bekzod Rakhimov", link);
  await b.goto(link);
  const choices = b.locator("main ul li button");
  await expect(choices).toHaveCount(3);
  await b.getByRole("button", { name: /Bekzod Rakhimov/ }).click();
  await expect(b).toHaveURL(/\/competition\/team/);
  // A wrong key does not let anyone in.
  const z = await open(browser, "badjoin");
  await signUp(z, "Someone Else", `/competition/join/${rows[0].id}?k=wrong-key`);
  await expect(z.getByRole("button", { name: /Aziza Karimova/ })).toHaveCount(0);
  const m = await db.query("select count(*)::int c from comp_members where team_id = $1", [rows[0].id]);
  expect(m.rows[0].c).toBe(3);
});

test("8 · second team registers", async ({ browser }) => {
  const t = await open(browser, "b1");
  await register(t, "Caravan Economists", ["Farrukh Tursunov", "Gulnora Saidova", "Jasur Ergashev"], 2);
  await expect(t).toHaveURL(/\/competition\/team/);
});

test("8b · when every place is taken, a new team joins the waiting list", async ({ browser }) => {
  await db.query("update comp_settings set max_teams = 2");
  const w = await open(browser, "wait");
  await register(w, "Waiting Wonders", ["Kamola Nazarova", "Laziz Umarov", "Malika Qodirova"]);
  await expect(w).toHaveURL(/\/competition\/team$/);
  await expect(w.getByTestId("team-status")).toHaveText("Waiting list");
  await expect(w.getByTestId("team-code")).toHaveText(/^SREI-\d{3}$/);
  // A waiting team cannot open the live competition.
  const st = await (await w.request.get("/api/competition/state")).json();
  expect(st.access).toBeUndefined();
  await db.query("update comp_settings set max_teams = 10");
  await db.query("delete from comp_teams where name = 'Waiting Wonders'");
});

test("9 · organizer login: wrong password refused, right one works", async ({ browser }) => {
  const o = await open(browser, "org");
  await o.goto("/competition/organizer");
  await expect(o).toHaveURL(/\/competition\/organizer\/login/);
  await o.getByLabel("Organizer password").fill("not-the-password");
  await o.getByRole("button", { name: "Sign in" }).click();
  await expect(o.locator("p[role=alert]")).toBeVisible();
  await o.getByLabel("Organizer password").fill(ORG_PASSWORD);
  await o.getByRole("button", { name: "Sign in" }).click();
  await expect(o).toHaveURL(/\/competition\/organizer$/);
  await expect(o.getByRole("heading", { name: "Competition" })).toBeVisible();
});

test("10 · participants cannot reach organizer or judge areas", async () => {
  const a = pages.a1;
  expect((await a.request.get("/api/competition/admin-state")).status()).toBeGreaterThanOrEqual(401);
  await a.goto("/competition/organizer");
  await expect(a).toHaveURL(/\/competition\/organizer\/login/);
  await a.goto("/competition/judge");
  await expect(a).toHaveURL(/\/competition\/judge\/login/);
  expect((await a.request.get("/api/competition/certificates?all=1")).status()).toBeGreaterThanOrEqual(401);
});

test("11–13 · competition code: required, wrong code rejected, right code accepted", async () => {
  const o = pages.org;
  await o.locator("#own-code").fill("ECON2026");
  await o.getByRole("button", { name: "Set", exact: true }).click();
  await expect(o.getByText("Announce this code")).toBeVisible();
  await o.getByRole("button", { name: "Start accepting code" }).click();
  await expect(o.getByText(/· Accepting entries/)).toBeVisible();
  await o.getByRole("button", { name: /Start competition/ }).click();
  await expect(o.locator(".pop-chip", { hasText: "live" })).toBeVisible();
  await o.getByRole("button", { name: "Unlock case" }).first().click();
  await expect(o.getByRole("button", { name: /Start 10-min timer/ })).toBeVisible();

  const a = pages.a1;
  // Without the code, the case is not reachable even by URL.
  await a.goto("/competition/team/case/1");
  await expect(a).toHaveURL(/\/competition\/team$/);
  await a.getByRole("button", { name: /Enter Competition/ }).first().click();
  await a.locator("#comp-code").fill("WRONG123");
  await a.getByRole("button", { name: "Unlock" }).click();
  await expect(a.locator("#code-msg")).not.toBeEmpty();
  await a.locator("#comp-code").fill("econ2026"); // case-insensitive
  await a.getByRole("button", { name: "Unlock" }).click();
  await expect(a.getByText("You're in!")).toBeVisible();
  const s = await state(a);
  expect(s.access).toBeTruthy();
});

test("14 · changing the code: the old code stops working, the new one works", async () => {
  const o = pages.org;
  await o.locator("#own-code").fill("NEWCODE7");
  await o.getByRole("button", { name: "Set", exact: true }).click();
  await expect(o.getByText("NEWCODE7")).toBeVisible();
  const b = pages.b1;
  await b.goto("/competition/team");
  await b.getByRole("button", { name: /Enter Competition/ }).first().click();
  await b.locator("#comp-code").fill("ECON2026");
  await b.getByRole("button", { name: "Unlock" }).click();
  await expect(b.locator("#code-msg")).not.toBeEmpty();
  await expect(b.getByText("You're in!")).toHaveCount(0);
  await b.locator("#comp-code").fill("NEWCODE7");
  await b.getByRole("button", { name: "Unlock" }).click();
  await expect(b.getByText("You're in!")).toBeVisible();
});

test("15–16 · organizer starts the case; teams see it with a server timer, never the judging notes", async () => {
  const o = pages.org;
  await o.getByRole("button", { name: /Start 10-min timer/ }).click();
  await expect(o.getByRole("button", { name: "Pause timer" })).toBeVisible();
  const a = pages.a1;
  await a.goto("/competition/team/case/1");
  await expect(a.getByRole("heading", { name: "When the Money From Abroad Shrinks" })).toBeVisible();
  await expect(a.getByText("Fictional scenario").first()).toBeVisible();
  const html = await a.content();
  expect(html).not.toContain("Strong answers");
  const s = await state(a);
  const r1 = s.rounds.find((r: { round: number }) => r.round === 1);
  expect(r1.stage).toBe("discussion");
  expect(r1.timer.state).toBe("running");
  const left = new Date(r1.timer.endsAt).getTime() - new Date(s.serverNow).getTime();
  expect(left).toBeGreaterThan(9 * 60_000);
  expect(left).toBeLessThanOrEqual(10 * 60_000);
});

test("17 · pausing freezes the timer for everyone; resuming continues it", async () => {
  const o = pages.org;
  await o.getByRole("button", { name: "Pause timer" }).click();
  await expect(o.getByRole("button", { name: "Resume timer" })).toBeVisible();
  const s1 = await state(pages.a1);
  const r = s1.rounds.find((x: { round: number }) => x.round === 1);
  expect(r.timer.state).toBe("paused");
  await pages.a1.waitForTimeout(2500);
  const s2 = await state(pages.a1);
  expect(s2.rounds.find((x: { round: number }) => x.round === 1).timer.remainingMs).toBe(r.timer.remainingMs);
  await o.getByRole("button", { name: "Resume timer" }).click();
  await expect(o.getByRole("button", { name: "Pause timer" })).toBeVisible();
});

test("18–19 · teammates edit one workspace together; work survives a refresh", async () => {
  const a = pages.a1;
  const b = pages.a2;
  await b.goto("/competition/team/case/1");
  await a.locator("#ws-problem").fill("Remittances fell 18%; rural southern households are hit hardest.");
  // Teammate sees it without reloading (polling).
  await expect(b.locator("#ws-problem")).toHaveValue(/Remittances fell 18%/, { timeout: 15_000 });
  await b.locator("#ws-policies").fill("Targeted cash transfers: 200,000 households × $50 × 12 months ≈ $120m.");
  await expect(a.locator("#ws-policies")).toHaveValue(/Targeted cash transfers/, { timeout: 15_000 });
  await a.locator("#ws-causes").fill("Kostrian currency fell 30%, construction slowdown.");
  await a.waitForTimeout(2500); // let autosave run
  await a.reload();
  await expect(a.locator("#ws-problem")).toHaveValue(/Remittances fell 18%/);
  await expect(a.locator("#ws-causes")).toHaveValue(/Kostrian currency/);
});

test("20 · team isolation: another team cannot read or write this team's workspace", async () => {
  const other = pages.b1;
  const r = await other.request.get("/api/competition/workspace?round=1");
  expect(r.ok()).toBeTruthy();
  const body = await r.json();
  expect(JSON.stringify(body)).not.toContain("Remittances fell 18%");
  // Signed-out requests are refused.
  const anon = await ctx.dup.request.get("/api/competition/workspace?round=1");
  expect(anon.status()).toBe(401);
  // Writing only ever touches the caller's own team row.
  await other.request.patch("/api/competition/workspace", { data: { round: 1, field: "problem", value: "Caravan notes" } });
  const { rows } = await db.query(
    "select t.name, w.fields->>'problem' p from comp_workspaces w join comp_teams t on t.id = w.team_id where w.round_number = 1 order by t.name",
  );
  expect(rows).toEqual([
    { name: "Caravan Economists", p: "Caravan notes" },
    { name: "Silk Traders", p: "Remittances fell 18%; rural southern households are hit hardest." },
  ]);
});

test("21 · only the team leader can submit", async () => {
  const o = pages.org;
  await o.getByRole("button", { name: /End discussion/ }).click();
  await expect(o.getByRole("button", { name: "Complete case" })).toBeVisible();
  const b = pages.a2; // not the leader
  await b.goto("/competition/team/case/1");
  await expect(b.getByText("Your team leader submits the final recommendation")).toBeVisible();
  await expect(b.getByRole("button", { name: "Submit recommendation" })).toHaveCount(0);
  const a = pages.a1; // leader
  await a.goto("/competition/team/case/1");
  await a.getByRole("button", { name: "Copy from workspace" }).click();
  await a.locator("#sub-outcomes").fill("Poverty stays near 14% instead of rising to 19%.");
  await a.locator("#sub-limitations").fill("Targeting errors; fiscal cost of $120m.");
  await a.getByRole("button", { name: "Submit recommendation" }).click();
  await expect(a.getByRole("status").filter({ hasText: /submitted/i })).toBeVisible();
  await expect(b.getByText("Your team leader has submitted")).toBeVisible({ timeout: 15_000 }).catch(async () => {
    await b.reload();
    await expect(b.getByText("Your team leader has submitted")).toBeVisible();
  });
});

test("22 · judges score independently; averages and totals are calculated", async ({ browser }) => {
  const o = pages.org;
  await o.goto("/competition/organizer/people");
  const acc = o.locator('section[aria-labelledby="h-acc"]');
  await acc.getByLabel("Name", { exact: true }).fill("Test Judge");
  await acc.getByLabel("Username").fill("judge.test");
  await acc.getByLabel("Password", { exact: true }).fill("judge-password-123");
  await acc.getByRole("button", { name: "Create judge account" }).click();
  await expect(acc.getByText("judge.test")).toBeVisible();

  const j = await open(browser, "judge");
  await j.goto("/competition/judge/login");
  await j.getByLabel("Username").fill("judge.test");
  await j.getByLabel("Password").fill("judge-password-123");
  await j.getByRole("button", { name: "Sign in" }).click();
  await expect(j).toHaveURL(/\/competition\/judge$/);
  const { rows } = await db.query("select id from comp_teams where name = 'Silk Traders'");
  const teamId = rows[0].id;
  async function score(p: Page, v: [number, number, number, number, number]) {
    await p.goto(`/competition/judge/${teamId}/1`);
    await expect(p.getByText("Poverty stays near 14%")).toBeVisible();
    await expect(p.getByText("Strong answers")).toBeVisible(); // judges do see the private notes
    const keys = ["understanding", "reasoning", "feasibility", "creativity", "presentation"];
    for (let i = 0; i < 5; i++) await p.locator(`#sc-${keys[i]}`).fill(String(v[i]));
    await p.locator("#sc-comments").fill("Clear costing.");
    await p.getByRole("button", { name: /Save score|Update score/ }).click();
    await expect(p.getByRole("button", { name: "Update score" })).toBeVisible();
  }
  await score(j, [18, 22, 20, 12, 13]); // 85
  // Out-of-range values are refused by the server.
  const before = await db.query("select count(*)::int c from comp_scores");
  await score(pages.org, [16, 20, 22, 10, 12]); // 80, organizer scoring as a judge
  const after = await db.query("select judge_id, total from comp_scores order by total desc");
  expect(after.rows.map((r) => r.total)).toEqual([85, 80]);
  expect(before.rows[0].c).toBe(1);
  const check = await db.query("update comp_scores set understanding = 101 where total = 85").catch((e) => e);
  expect(String(check)).toMatch(/check constraint/);
});

test("23 · leaderboard stays hidden until the organizer publishes it", async () => {
  const page = pages.viewer;
  await page.goto("/competition/results");
  await expect(page.getByRole("heading", { name: "Results are being reviewed." })).toBeVisible();
  await expect(page.getByText("Silk Traders")).toHaveCount(0);

  const o = pages.org;
  await o.goto("/competition/organizer/results");
  await expect(o.getByText("82.5").first()).toBeVisible(); // (85 + 80) / 2
  await o.getByRole("button", { name: "Finalize results" }).click();
  await o.getByRole("button", { name: "Publish results" }).click();
  await expect(o.getByRole("button", { name: "Unpublish" })).toBeVisible();

  await page.reload();
  await expect(page.getByText("Silk Traders").first()).toBeVisible();
  await expect(page.getByText("Results are being reviewed.")).toHaveCount(0);
});

test("24 · certificates: need a founder signature, then generate valid PDFs", async () => {
  const o = pages.org;
  await o.goto("/competition/organizer/people");
  const f = o.locator('section[aria-labelledby="h-founder"]');
  await f.getByLabel("Full name").last().fill("Muhammadjon Ulashov");
  await f.getByLabel("Role / title").last().fill("Founder and Organizer");
  await f.locator("#sig-founder").setInputFiles({ name: "signature.png", mimeType: "image/png", buffer: PNG });
  await f.getByRole("button", { name: "Add founder" }).click();
  await expect(f.locator('input[name="name"][value="Muhammadjon Ulashov"]')).toHaveCount(1);
  // The signature image is private.
  const sig = await db.query("select i.id, i.is_public from comp_people p join comp_images i on i.id = p.signature_id");
  expect(sig.rows[0].is_public).toBe(false);
  const anon = await ctx.dup.request.get(`/api/competition/images/${sig.rows[0].id}`);
  expect(anon.status()).toBeGreaterThanOrEqual(401);

  await o.goto("/competition/organizer/results");
  await o.getByRole("button", { name: "Issue certificates" }).click();
  await expect.poll(async () => (await db.query("select count(*)::int c from comp_certificates")).rows[0].c).toBeGreaterThanOrEqual(3);
  const awards = await db.query(
    "select m.full_name, c.award from comp_certificates c join comp_members m on m.id = c.member_id join comp_teams t on t.id = m.team_id where t.name = 'Silk Traders'",
  );
  expect(awards.rows.every((r) => r.award === "first")).toBeTruthy();
  const pdf = await o.request.get("/api/competition/certificates?all=1");
  expect(pdf.ok()).toBeTruthy();
  expect(pdf.headers()["content-type"]).toContain("application/pdf");
  const buf = await pdf.body();
  expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
  expect(buf.length).toBeGreaterThan(5000);
});

test("25 · completing the case closes submissions on the server", async () => {
  const o = pages.org;
  await o.goto("/competition/organizer");
  await o.getByRole("button", { name: "Complete case" }).click();
  await expect(o.getByRole("button", { name: "Unlock case" }).first()).toBeVisible();
  const r = await pages.a1.request.patch("/api/competition/workspace", { data: { round: 1, field: "problem", value: "late edit" } });
  expect(r.status()).toBeGreaterThanOrEqual(400);
});

test("26 · mobile: competition pages fit the screen and pass axe", async ({ browser }) => {
  const m = await browser.newContext({ viewport: { width: 375, height: 760 }, isMobile: true, hasTouch: true });
  await m.addCookies((await ctx.a1.cookies()).map((c) => ({ ...c })));
  const p = await m.newPage();
  for (const url of ["/competition", "/competition/register", "/competition/team", "/competition/team/case/1", "/competition/results"]) {
    await p.goto(url);
    await p.waitForLoadState("networkidle");
    await p.waitForTimeout(1200); // let entrance animations finish before checking contrast
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `${url} overflows horizontally`).toBeLessThanOrEqual(1);
    const axe = await new AxeBuilder({ page: p as never }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(axe.violations.map((v) => `${url}: ${v.id} ${v.nodes.map((n) => n.html.slice(0, 120)).join(" | ")}`)).toEqual([]);
  }
  await m.close();
});
