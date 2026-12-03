"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { query } from "@/lib/server/db";
import { rateLimit } from "@/lib/server/ratelimit";
import { elevate, endElevation, isAdminAccount, logActivity, requireAdmin } from "@/lib/server/admin-auth";
import { notify, notifyMany } from "@/lib/server/member";
import { getUser } from "@/lib/server/session";
import { endSession as endCompSession, startOrganizerSession } from "@/lib/server/comp/core";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const back = (path: string, msg: string, key: "msg" | "error" = "msg"): never =>
  redirect(`${path}${path.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(msg)}`);

/* ------------------------------ step-up ------------------------------ */

export type VerifyState = { error?: string };

export async function verifyAdmin(_: VerifyState, f: FormData): Promise<VerifyState> {
  const user = await getUser();
  if (!user || !(await isAdminAccount(user))) return { error: "Not available." };
  if (!(await rateLimit(`admin-step-up:${user.id}`, 5, 600))) return { error: "Too many attempts. Wait 10 minutes and try again." };
  const password = String(f.get("password") ?? "");
  const r = await elevate(password);
  if (r === "denied") return { error: "That password is not correct." };
  // Administrators also run the Case Competition: open the organizer panel for this browser.
  await startOrganizerSession().catch(() => {});
  redirect("/admin");
}

export async function endAdminSession() {
  const admin = await requireAdmin();
  await logActivity(admin, "admin.end_session");
  await endElevation();
  await endCompSession().catch(() => {});
  redirect("/");
}

/* ------------------------------ users ------------------------------ */

const userAction = z.object({
  userId: z.string().min(1).max(100),
  op: z.enum(["suspend", "reactivate", "role-member", "role-judge"]),
  back: z.string().startsWith("/admin/users").max(300),
});

export async function updateUser(f: FormData) {
  const admin = await requireAdmin();
  const p = userAction.safeParse({ userId: str(f, "userId"), op: str(f, "op"), back: str(f, "back") || "/admin/users" });
  if (!p.success) back("/admin/users", "Invalid request.", "error");
  const { userId, op } = p.data!;
  const rows = await query<{ email: string }>(`select email from "user" where id = $1`, [userId]);
  if (!rows[0]) back(p.data!.back, "That account no longer exists.", "error");
  const email = rows[0].email;
  if (op === "suspend" && (await isAdminAccount({ id: userId, email }))) {
    await logActivity(admin, "user.suspend", email, "refused: administrator");
    back(p.data!.back, "Administrator accounts cannot be suspended here.", "error");
  }
  if (op === "suspend" || op === "reactivate") {
    const status = op === "suspend" ? "suspended" : "active";
    await query(
      `insert into member_settings (user_id, status) values ($1, $2)
       on conflict (user_id) do update set status = excluded.status, updated_at = now()`,
      [userId, status],
    );
    if (status === "suspended") await query(`delete from "session" where "userId" = $1`, [userId]);
    await logActivity(admin, `user.${op}`, email);
  } else {
    const role = op === "role-judge" ? "judge" : "member";
    await query(
      `insert into member_settings (user_id, role) values ($1, $2)
       on conflict (user_id) do update set role = excluded.role, updated_at = now()`,
      [userId, role],
    );
    await logActivity(admin, "user.set_role", `${email} → ${role}`);
  }
  revalidatePath("/admin/users");
  back(p.data!.back, "Saved.");
}

/* ---------------------------- administrators ---------------------------- */

const adminBack = "/admin/admins";

/** Grants administrator access to an existing account. Any elevated administrator may do this; it is logged. */
export async function addAdmin(f: FormData) {
  const admin = await requireAdmin();
  const email = str(f, "email").toLowerCase();
  if (!z.string().email().max(254).safeParse(email).success) back(adminBack, "Enter a valid email address.", "error");
  const rows = await query<{ id: string; email: string; name: string }>(`select id, email, name from "user" where lower(email) = $1`, [email]);
  const u = rows[0];
  if (!u) {
    await logActivity(admin, "admin.grant", email, "refused: no account");
    back(adminBack, "No SREI account uses that email. Ask them to create an account first, then add them here.", "error");
  }
  if (await isAdminAccount(u!)) back(adminBack, `${u!.email} is already an administrator.`, "error");
  const suspended = await query("select 1 from member_settings where user_id = $1 and status = 'suspended'", [u!.id]);
  if (suspended.length) back(adminBack, "That account is suspended. Reactivate it first.", "error");
  await query(
    `insert into admin_users (email, user_id, added_by) values ($1, $2, $3)
     on conflict (email) do update set user_id = excluded.user_id, added_by = excluded.added_by`,
    [u!.email.toLowerCase(), u!.id, admin.email],
  );
  await notify(u!.id, {
    category: "account",
    title: "You are now an administrator",
    body: "You can open the admin dashboard from your account menu. You will be asked to confirm your password first.",
    link: "/admin",
  });
  await logActivity(admin, "admin.grant", u!.email);
  revalidatePath(adminBack);
  back(adminBack, `${u!.name || u!.email} is now an administrator.`);
}

/** Removes administrator access. The owner account cannot be removed, and you cannot remove yourself. */
export async function removeAdmin(f: FormData) {
  const admin = await requireAdmin();
  const email = str(f, "email").toLowerCase();
  const rows = await query<{ email: string; user_id: string | null; is_owner: boolean }>("select email, user_id, is_owner from admin_users where email = $1", [email]);
  const row = rows[0];
  if (!row) back(adminBack, "That administrator was already removed.", "error");
  if (row!.is_owner) {
    await logActivity(admin, "admin.revoke", email, "refused: owner");
    back(adminBack, "The owner account cannot be removed.", "error");
  }
  if (row!.user_id === admin.id || email === admin.email.toLowerCase()) back(adminBack, "You cannot remove your own access. Ask another administrator.", "error");
  await query("delete from admin_users where email = $1 and not is_owner", [email]);
  if (row!.user_id) await query("delete from admin_elevations where user_id = $1", [row!.user_id]);
  await logActivity(admin, "admin.revoke", email);
  revalidatePath(adminBack);
  back(adminBack, `${email} is no longer an administrator.`);
}

/* ---------------------------- categories ---------------------------- */

const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

const categorySchema = z.object({
  name: z.string().min(2, "The name needs at least 2 characters.").max(80),
  slug: z.string().regex(/^[a-z0-9-]{2,60}$/, "The address may use lower-case letters, numbers and hyphens."),
  description: z.string().max(400),
  sort: z.coerce.number().int().min(0).max(999),
});

function revalidatePublic() {
  for (const p of ["/", "/articles", "/papers", "/briefs", "/search-index.json", "/sitemap.xml"]) revalidatePath(p);
}

export async function saveCategory(f: FormData) {
  const admin = await requireAdmin();
  const id = Number(str(f, "id")) || null;
  const p = categorySchema.safeParse({
    name: str(f, "name"),
    slug: str(f, "slug") || slugify(str(f, "name")),
    description: str(f, "description"),
    sort: str(f, "sort") || "0",
  });
  if (!p.success) back("/admin/categories", p.error.issues[0].message, "error");
  const c = p.data!;
  try {
    if (id) {
      await query("update post_categories set name = $1, slug = $2, description = $3, sort = $4 where id = $5", [c.name, c.slug, c.description, c.sort, id]);
      await logActivity(admin, "category.update", c.name);
    } else {
      await query("insert into post_categories (name, slug, description, sort) values ($1,$2,$3,$4)", [c.name, c.slug, c.description, c.sort]);
      await logActivity(admin, "category.create", c.name);
    }
  } catch (e) {
    if ((e as { code?: string }).code === "23505") back("/admin/categories", "Another category already uses that address.", "error");
    throw e;
  }
  revalidatePath("/admin/categories");
  revalidatePublic();
  back("/admin/categories", "Category saved.");
}

export async function deleteCategory(f: FormData) {
  const admin = await requireAdmin();
  const id = Number(str(f, "id"));
  if (str(f, "confirm") !== "yes") back("/admin/categories", "Tick the confirmation box to delete a category.", "error");
  const rows = await query<{ name: string }>("delete from post_categories where id = $1 returning name", [id]);
  await logActivity(admin, "category.delete", rows[0]?.name ?? String(id), rows[0] ? "ok" : "not found");
  revalidatePath("/admin/categories");
  revalidatePublic();
  back("/admin/categories", rows[0] ? `Deleted “${rows[0].name}”. Its posts are now uncategorised.` : "Category not found.");
}

/* --------------------------- announcements --------------------------- */

const announcementSchema = z.object({
  title: z.string().min(2, "Add a title.").max(160),
  body: z.string().max(2000),
  link: z
    .string()
    .max(300)
    .refine((v) => v === "" || (v.startsWith("/") && !v.startsWith("//")) || /^https:\/\//.test(v), "Links must start with / or https://"),
  placement: z.enum(["dashboard", "forum", "competition", "all"]),
});

export async function createAnnouncement(f: FormData) {
  const admin = await requireAdmin();
  const p = announcementSchema.safeParse({ title: str(f, "title"), body: str(f, "body"), link: str(f, "link"), placement: str(f, "placement") });
  if (!p.success) back("/admin/announcements", p.error.issues[0].message, "error");
  const a = p.data!;
  const rows = await query<{ id: number }>(
    "insert into site_announcements (title, body, link, placement, created_by) values ($1,$2,$3,$4,$5) returning id",
    [a.title, a.body, a.link, a.placement, admin.id],
  );
  const id = rows[0].id;
  if (f.get("notify") === "on") {
    await notifyMany("all", { category: "events", title: a.title, body: a.body, link: a.link || "/dashboard", dedupeKey: `announcement-${id}` });
  }
  await logActivity(admin, "announcement.create", `#${id} ${a.title}${f.get("notify") === "on" ? " (members notified)" : ""}`);
  for (const p of ["/admin/announcements", "/dashboard", "/forum", "/competition"]) revalidatePath(p);
  back("/admin/announcements", "Announcement published.");
}

export async function toggleAnnouncement(f: FormData) {
  const admin = await requireAdmin();
  const id = Number(str(f, "id"));
  const rows = await query<{ active: boolean; title: string }>(
    "update site_announcements set active = not active where id = $1 returning active, title",
    [id],
  );
  await logActivity(admin, rows[0]?.active ? "announcement.activate" : "announcement.deactivate", `#${id} ${rows[0]?.title ?? ""}`);
  for (const p of ["/admin/announcements", "/dashboard", "/forum", "/competition"]) revalidatePath(p);
  back("/admin/announcements", rows[0]?.active ? "Announcement shown again." : "Announcement hidden.");
}

/* ----------------------------- settings ----------------------------- */

export async function saveSettings(f: FormData) {
  const admin = await requireAdmin();
  const open = f.get("signups_open") === "on";
  await query("update platform_settings set signups_open = $1, updated_at = now() where id = 1", [open]);
  await logActivity(admin, "settings.signups", open ? "open" : "paused");
  revalidatePath("/admin/settings");
  back("/admin/settings", "Settings saved.");
}
